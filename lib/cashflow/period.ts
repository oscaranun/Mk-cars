import { addMonth, roundCash } from "./model"
import { operationCounts, type OperationCounts } from "./classify"
import { OPERATING_EXPENSE, OPERATING_INCOME, type Movement, type RealFlow } from "./real"
import type { Dataset } from "./types"

/** Fallback only when there is no data at all; the real start comes from `resolveOperationsStart`. */
export const DEFAULT_START = "2026-11-04"

export type PeriodMode = "mes" | "operativo" | "inicio" | "personalizado"
/** `days` counts the calendar days elapsed in the period, both ends included and capped at today. */
export type Period = {
  mode: PeriodMode
  key: string
  from: string
  to: string
  label: string
  days: number
  /** YYYY-MM for "mes", operating month number for "operativo". */
  ref: string
}
export type PeriodParams = { modo?: string; desde?: string; hasta?: string; mes?: string; n?: string }

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const LONG_MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
]
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export const shortDate = (date: string) =>
  `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
export const monthName = (month: string) => `${LONG_MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`
const validDate = (value: string | undefined): value is string =>
  !!value && DATE_RE.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value
const lastDay = (month: string) => {
  const [y, m] = month.split("-").map(Number)
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`
}
const shiftDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const dayCount = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1
/** Same day of month `offset` months later, clamped to the month's last day (31 ene + 1 = 28 feb). */
const addMonthsToDate = (date: string, offset: number) => {
  const month = addMonth(date.slice(0, 7), offset)
  const end = lastDay(month)
  const same = `${month}-${date.slice(8, 10)}`
  return same < end ? same : end
}

function makePeriod(mode: PeriodMode, from: string, to: string, today: string, label: string, ref = ""): Period {
  const end = to < today ? to : today
  return { mode, key: `${from}_${to}`, from, to, label, days: from > end ? 0 : dayCount(from, end), ref }
}

/** Operating month n (1-based) runs from start + (n−1) months to the day before start + n months. */
export function operatingMonthRange(start: string, n: number) {
  return { from: addMonthsToDate(start, n - 1), to: shiftDays(addMonthsToDate(start, n), -1) }
}
export function currentOperatingMonth(start: string, today: string) {
  let n = 1
  while (n < 600 && operatingMonthRange(start, n + 1).from <= today) n++
  return n
}

export function calendarMonthPeriod(month: string, today: string): Period {
  const from = `${month}-01`
  const to = month === today.slice(0, 7) ? today : lastDay(month)
  return makePeriod("mes", from, to, today, monthName(month), month)
}
export function operatingMonthPeriod(start: string, n: number, today: string): Period {
  const { from, to } = operatingMonthRange(start, n)
  const end = to > today ? today : to
  return makePeriod("operativo", from, end, today, `Mes operativo ${n} (${shortDate(from)} – ${shortDate(to)})`, String(n))
}
export function sinceStartPeriod(start: string, today: string): Period {
  const to = today < start ? start : today
  return makePeriod("inicio", start, to, today, `Desde el inicio (${shortDate(start)} – ${shortDate(to)})`)
}

export function resolvePeriod(params: PeriodParams, today: string, start: string = DEFAULT_START, fallback: PeriodMode = "mes"): Period {
  const mode = (["mes", "operativo", "inicio", "personalizado"] as const).find((m) => m === params.modo) ?? fallback
  if (mode === "personalizado") {
    let from = validDate(params.desde) ? params.desde : start
    let to = validDate(params.hasta) ? params.hasta : today
    if (from > to) [from, to] = [to, from]
    return makePeriod("personalizado", from, to, today, `${shortDate(from)} – ${shortDate(to)}`)
  }
  if (mode === "inicio") return sinceStartPeriod(start, today)
  if (mode === "operativo") {
    const max = currentOperatingMonth(start, today)
    const n = Math.min(max, Math.max(1, Math.trunc(Number(params.n)) || max))
    return operatingMonthPeriod(start, n, today)
  }
  const month = params.mes && /^\d{4}-\d{2}$/.test(params.mes) && params.mes <= today.slice(0, 7) ? params.mes : today.slice(0, 7)
  return calendarMonthPeriod(month, today)
}

/** Selector options: every calendar and operating month since the start. */
export function periodOptions(start: string, today: string) {
  const calendar: { value: string; label: string }[] = []
  for (let m = today.slice(0, 7); m >= start.slice(0, 7) && calendar.length < 240; m = addMonth(m, -1))
    calendar.push({ value: m, label: monthName(m) })
  const operating: { value: string; label: string }[] = []
  for (let n = currentOperatingMonth(start, today); n >= 1; n--) {
    const r = operatingMonthRange(start, n)
    operating.push({ value: String(n), label: `Mes ${n} · ${shortDate(r.from)} – ${shortDate(r.to)}` })
  }
  return { calendar, operating }
}

/**
 * The comparable preceding period: same days of the previous calendar month, the previous operating month,
 * or the same length right before for "personalizado". "Desde el inicio" has nothing before it.
 */
export function previousPeriod(period: Period, start: string = DEFAULT_START): Period | null {
  if (period.mode === "inicio") return null
  if (period.mode === "operativo") {
    const n = Number(period.ref)
    if (n <= 1) return null
    const r = operatingMonthRange(start, n - 1)
    const to = shiftDays(r.from, period.days - 1)
    return makePeriod("operativo", r.from, to < r.to ? to : r.to, r.to, `Mes operativo ${n - 1}`, String(n - 1))
  }
  if (period.mode === "mes") {
    const month = addMonth(period.from.slice(0, 7), -1)
    const end = lastDay(month)
    const sameDay = `${month}-${period.to.slice(8, 10)}`
    const to = sameDay < end ? sameDay : end
    return makePeriod("mes", `${month}-01`, to, to, monthName(month), month)
  }
  const to = shiftDays(period.from, -1)
  const from = shiftDays(to, -(dayCount(period.from, period.to) - 1))
  return makePeriod("personalizado", from, to, to, `${shortDate(from)} – ${shortDate(to)}`)
}

export type PeriodSummary = {
  counts: OperationCounts
  /** Cobros de servicios (sin adicionales). */
  serviceIncome: number
  /** Adicionales (propinas) cobrados. */
  extrasIncome: number
  otherIncome: number
  operatingIncome: number
  staff: number
  fixed: number
  variable: number
  operatingExpense: number
  /** Resultado operativo recurrente. */
  operatingNet: number
  margin: number | null
  extraordinary: number
  /** Resultado después de gastos extraordinarios = flujo de fondos operativo. */
  afterExtraordinary: number
  operatingFlow: number
  initialInvestment: number
  additionalInvestment: number
  investingFlow: number
  contributions: number
  withdrawals: number
  partnerFlow: number
  netFlow: number
  /** Net flow from the start of activity up to the end of the period. */
  cumulativeNet: number
  openingCash: number
  /** Saldo real disponible en cuentas y efectivo al cierre del período. */
  closingCash: number
  /** closingCash by payment method; `other` holds the opening balance and rows without a method. */
  cashByMethod: { lemon: number; transfer: number; cash: number; other: number }
  /** Pending of collection for every job performed up to the end of the period. */
  receivableToDate: number
  recovery: {
    initialInvestment: number
    additionalInvestment: number
    capitalTotal: number
    operatingResultToDate: number
    theoreticalShare: number | null
    distributions: number
    effectiveShare: number | null
    pendingCapital: number
  }
  movements: number
}

const VARIABLE = new Set(["materials", "fees", "operating"])
const signed = (m: Movement) => (m.direction === "income" ? m.amount : -m.amount)

/**
 * The single source for both Finanzas and Flujo de fondos: classified movements from `buildRealFlow`
 * filtered by their real payment/collection date, plus job counts by performed date.
 */
export function summarizePeriod(flow: RealFlow, data: Dataset, period: Period, openingBalance: number): PeriodSummary {
  const active = flow.movements.filter((m) => !m.excluded && m.date <= flow.today)
  const inRange = active.filter((m) => m.date >= period.from && m.date <= period.to)
  const total = (rows: Movement[], test: (m: Movement) => boolean) =>
    roundCash(rows.filter(test).reduce((s, m) => s + m.amount, 0))

  const serviceIncome = total(inRange, (m) => m.origin === "cobro")
  const extrasIncome = total(inRange, (m) => m.origin === "propina")
  const otherIncome = total(inRange, (m) => m.section === "other_income")
  const operatingIncome = roundCash(serviceIncome + extrasIncome + otherIncome)
  const staff = total(inRange, (m) => m.section === "worker")
  const fixed = total(inRange, (m) => m.section === "fixed")
  const variable = total(inRange, (m) => VARIABLE.has(m.section))
  const operatingExpense = roundCash(staff + fixed + variable)
  const operatingNet = roundCash(operatingIncome - operatingExpense)
  const extraordinary = total(inRange, (m) => m.section === "extraordinary")
  const afterExtraordinary = roundCash(operatingNet - extraordinary)
  const initialInvestment = total(inRange, (m) => m.section === "investment" && m.financeClass === "initial_investment")
  const additionalInvestment = total(inRange, (m) => m.section === "investment" && m.financeClass !== "initial_investment")
  const contributions = total(inRange, (m) => m.section === "capital")
  const withdrawals = total(inRange, (m) => m.section === "withdrawal")
  const investingFlow = roundCash(-(initialInvestment + additionalInvestment))
  const partnerFlow = roundCash(contributions - withdrawals)
  const netFlow = roundCash(inRange.reduce((s, m) => s + signed(m), 0))

  const openingCash = roundCash(openingBalance + active.filter((m) => m.date < period.from).reduce((s, m) => s + signed(m), 0))
  const toDate = active.filter((m) => m.date <= period.to)
  const closingCash = roundCash(openingCash + netFlow)
  const start = flow.firstDate ?? period.from
  const cumulativeNet = roundCash(active.filter((m) => m.date >= start && m.date <= period.to).reduce((s, m) => s + signed(m), 0))
  const byMethod = { lemon: 0, transfer: 0, cash: 0, other: openingBalance }
  for (const m of toDate) {
    const key =
      m.method === "lemon" ? "lemon" : m.method === "transferencia" ? "transfer" : m.method === "efectivo" ? "cash" : "other"
    byMethod[key] += signed(m)
  }

  const initialToDate = total(toDate, (m) => m.section === "investment" && m.financeClass === "initial_investment")
  const additionalToDate = total(toDate, (m) => m.section === "investment" && m.financeClass !== "initial_investment")
  const capitalTotal = roundCash(initialToDate + additionalToDate)
  const operatingResultToDate = roundCash(
    toDate.reduce(
      (s, m) =>
        m.date < start
          ? s
          : OPERATING_INCOME.has(m.section)
            ? s + m.amount
            : OPERATING_EXPENSE.has(m.section) || m.section === "extraordinary"
              ? s - m.amount
              : s,
      0,
    ),
  )
  const distributions = total(toDate, (m) => m.section === "withdrawal")
  const counts = operationCounts(data, period.from, period.to, flow.today)
  const receivable = operationCounts(data, start < period.from ? start : period.from, period.to, flow.today)

  return {
    counts,
    serviceIncome,
    extrasIncome,
    otherIncome,
    operatingIncome,
    staff,
    fixed,
    variable,
    operatingExpense,
    operatingNet,
    margin: operatingIncome > 0 ? operatingNet / operatingIncome : null,
    extraordinary,
    afterExtraordinary,
    operatingFlow: afterExtraordinary,
    initialInvestment,
    additionalInvestment,
    investingFlow,
    contributions,
    withdrawals,
    partnerFlow,
    netFlow,
    cumulativeNet,
    openingCash,
    closingCash,
    cashByMethod: {
      lemon: roundCash(byMethod.lemon),
      transfer: roundCash(byMethod.transfer),
      cash: roundCash(byMethod.cash),
      other: roundCash(byMethod.other),
    },
    receivableToDate: receivable.pendingAmount,
    recovery: {
      initialInvestment: initialToDate,
      additionalInvestment: additionalToDate,
      capitalTotal,
      operatingResultToDate,
      theoreticalShare: capitalTotal > 0 ? operatingResultToDate / capitalTotal : null,
      distributions,
      effectiveShare: capitalTotal > 0 ? distributions / capitalTotal : null,
      pendingCapital: roundCash(Math.max(0, capitalTotal - operatingResultToDate)),
    },
    movements: inRange.length,
  }
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null
  return (current - previous) / Math.abs(previous)
}
