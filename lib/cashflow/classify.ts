import { argentinaDate, roundCash } from "./model"
import type { Bucket, Config, Dataset, FinanceClass } from "./types"

/**
 * First real day of activity: the earliest non-demo service or payment, or the date set in Master if it is
 * earlier. Both tabs use this same date so "Desde el inicio" and operating months always line up.
 */
export function resolveOperationsStart(config: Config, data: Dataset): string | null {
  const demo = new Set(data.demoClientIds)
  const dates: string[] = []
  for (const s of data.services) if (!(s.client_id && demo.has(s.client_id))) dates.push(argentinaDate(s.performed_at))
  for (const p of data.payments) if (!p.voided_at) dates.push(argentinaDate(p.paid_at))
  const firstReal = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : null
  const configured = config.actual.startDate
  if (configured && (!firstReal || configured < firstReal)) return configured
  return firstReal
}

/** Expense class implied by the Finanzas category/rules when the user has not classified the movement. */
export function defaultExpenseClass(
  bucket: Bucket,
  category: string,
  date: string,
  start: string | null,
): FinanceClass {
  if (bucket === "worker") return "staff"
  if (bucket === "fixed") return "fixed"
  if (bucket === "withdrawal") return "partner_withdrawal"
  if (bucket === "extraordinary") return "extraordinary"
  if (bucket === "investment") {
    // "Inversión en equipamiento – Reposición extraordinaria" is a one-off repair/replacement, not new capital.
    if (category === "inversion_equipamiento") return "extraordinary"
    return start && date < start ? "initial_investment" : "additional_investment"
  }
  return "variable"
}

const VARIABLE_SECTIONS = new Set<Bucket>(["materials", "fees", "operating"])
/** Section of the flow table for a class; variable keeps its detailed sub-section (insumos, comisiones de cobro…). */
export function sectionForClass(financeClass: FinanceClass, bucket: Bucket): Bucket {
  switch (financeClass) {
    case "fixed":
      return "fixed"
    case "variable":
      return VARIABLE_SECTIONS.has(bucket) ? bucket : "operating"
    case "staff":
      return "worker"
    case "extraordinary":
      return "extraordinary"
    case "initial_investment":
    case "additional_investment":
      return "investment"
    case "partner_withdrawal":
      return "withdrawal"
  }
}

export type OperationCounts = {
  /** Trabajos realizados: one per appointment (or per walk-in service). */
  services: number
  /** Vehículos lavados: a job with several vehicles counts each one. */
  vehicles: number
  /** Facturación devengada de los servicios realizados en el período. */
  billed: number
  paidServices: number
  pendingServices: number
  pendingAmount: number
  /** Adicionales (propinas) cobrados en el período. */
  extras: number
  extrasAmount: number
  ticketPerService: number | null
  ticketPerVehicle: number | null
}

/**
 * Counts every job once by its performed date. "Cobrado" compares what the job billed with every non-voided
 * service payment linked to it up to today, so a job paid later is not counted as pending.
 */
export function operationCounts(data: Dataset, from: string, to: string, today: string): OperationCounts {
  const end = to < today ? to : today
  const demo = new Set(data.demoClientIds)
  const appointments = new Map(data.appointments.map((a) => [a.id, a]))
  const demoAppointments = new Set(
    data.appointments.filter((a) => a.client_id && demo.has(a.client_id)).map((a) => a.id),
  )
  const vehiclesPer = new Map<string, number>()
  for (const line of data.vehicleLines) vehiclesPer.set(line.appointment_id, (vehiclesPer.get(line.appointment_id) ?? 0) + 1)
  const paid = new Map<string, number>()
  let extras = 0,
    extrasAmount = 0
  for (const p of data.payments) {
    if (p.voided_at || (p.appointment_id && demoAppointments.has(p.appointment_id))) continue
    const day = argentinaDate(p.paid_at)
    if (day > today) continue
    if (p.kind === "propina") {
      if (day >= from && day <= end) {
        extras++
        extrasAmount += Number(p.amount)
      }
      continue
    }
    const key = p.appointment_id ?? p.service_id
    if (key) paid.set(key, (paid.get(key) ?? 0) + Number(p.amount))
  }

  const jobs = new Map<string, { price: number; vehicles: number }>()
  const withService = new Set<string>()
  for (const s of data.services) {
    if (s.appointment_id) withService.add(s.appointment_id)
    if ((s.client_id && demo.has(s.client_id)) || (s.appointment_id && demoAppointments.has(s.appointment_id))) continue
    if (s.appointment_id && ["cancelado", "rechazado"].includes(appointments.get(s.appointment_id)?.status ?? "")) continue
    const day = argentinaDate(s.performed_at)
    if (day < from || day > end) continue
    const key = s.appointment_id ?? s.id
    const job = jobs.get(key) ?? { price: 0, vehicles: s.appointment_id ? Math.max(1, vehiclesPer.get(s.appointment_id) ?? 1) : 1 }
    job.price += Number(s.final_price)
    jobs.set(key, job)
  }
  for (const a of data.appointments) {
    if (a.status !== "realizado" || withService.has(a.id) || demoAppointments.has(a.id)) continue
    const date = a.confirmed_start ?? a.requested_start
    if (!date) continue
    const day = argentinaDate(date)
    if (day < from || day > end) continue
    jobs.set(a.id, {
      price: Number(a.adjusted_price ?? Math.max(0, Number(a.agreed_price ?? 0) - Number(a.discount ?? 0))),
      vehicles: Math.max(1, vehiclesPer.get(a.id) ?? 1),
    })
  }

  let vehicles = 0,
    billed = 0,
    paidServices = 0,
    pendingServices = 0,
    pendingAmount = 0
  for (const [key, job] of jobs) {
    vehicles += job.vehicles
    billed += job.price
    const due = job.price - (paid.get(key) ?? 0)
    if (due > 0.5) {
      pendingServices++
      pendingAmount += due
    } else paidServices++
  }
  billed = roundCash(billed)
  return {
    services: jobs.size,
    vehicles,
    billed,
    paidServices,
    pendingServices,
    pendingAmount: roundCash(pendingAmount),
    extras,
    extrasAmount: roundCash(extrasAmount),
    ticketPerService: jobs.size ? roundCash(billed / jobs.size) : null,
    ticketPerVehicle: vehicles ? roundCash(billed / vehicles) : null,
  }
}
