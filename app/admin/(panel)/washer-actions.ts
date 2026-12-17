"use server"

import { getAdminClient } from "@/lib/admin/auth"
import { addDays, formatTime, formatWhatsapp, isValidDate, money, startOfArgentinaDay } from "@/lib/admin/format"
import { AR_TIMEZONE } from "@/lib/booking"

export type WasherScheduleResult = { ok: true; text: string; count: number } | { ok: false; message: string }

type Row = {
  confirmed_start: string
  address: string | null
  neighborhood: string | null
  service: string
  contact_name: string | null
  agreed_price: number | string | null
  adjusted_price: number | string | null
  discount: number | string | null
  amount_paid: number | string | null
  payment_status: string | null
  client: { full_name: string; whatsapp: string | null } | null
  appointment_vehicles: { id: string }[] | null
  appointment_notes: { body: string; created_at: string }[] | null
}

const mapsLink = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

function dayTitle(date: string) {
  return new Date(`${date}T12:00:00-03:00`).toLocaleDateString("es-AR", {
    timeZone: AR_TIMEZONE,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  })
}

function balanceDue(r: Row) {
  if (r.payment_status && !["pendiente", "parcial"].includes(r.payment_status)) return 0
  const price =
    r.adjusted_price != null
      ? Number(r.adjusted_price)
      : Math.max(0, Number(r.agreed_price ?? 0) - Number(r.discount ?? 0))
  return Math.max(0, price - Number(r.amount_paid ?? 0))
}

function block(r: Row) {
  const vehicles = r.appointment_vehicles?.length ?? 0
  const service = vehicles > 1 ? `${r.service} · ${vehicles} vehículos` : r.service
  const lines = [`*${formatTime(r.confirmed_start)}* · ${r.contact_name || r.client?.full_name || "Cliente"}`, `Servicio: ${service}`]
  if (r.neighborhood?.trim()) lines.push(`Barrio: ${r.neighborhood.trim()}`)
  if (r.address?.trim()) lines.push(`Dir: ${r.address.trim()}`)
  if (r.client?.whatsapp) lines.push(`Tel: ${formatWhatsapp(r.client.whatsapp)}`)
  const due = balanceDue(r)
  if (due > 0) lines.push(`Cobrar: ${money(due)}`)
  const notes = [...(r.appointment_notes ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((n) => n.body.trim().replace(/\s+/g, " "))
    .filter(Boolean)
  if (notes.length) lines.push(`Notas: ${notes.join(" / ")}`)
  if (r.address?.trim()) lines.push(`Maps: ${mapsLink(r.address.trim())}`)
  return lines.join("\n")
}

export async function getWasherSchedule(date: string): Promise<WasherScheduleResult> {
  if (typeof date !== "string" || !isValidDate(date)) return { ok: false, message: "Fecha inválida." }
  const supabase = await getAdminClient()
  if (!supabase) return { ok: false, message: "Tu sesión expiró. Volvé a iniciar sesión." }

  const { data, error } = await supabase
    .from("appointments")
    .select(
      "confirmed_start, address, neighborhood, service, contact_name, agreed_price, adjusted_price, discount, amount_paid, payment_status, client:clients!inner(full_name, whatsapp, is_demo), appointment_vehicles(id), appointment_notes(body, created_at)",
    )
    .eq("client.is_demo", false)
    .in("status", ["confirmado", "reprogramado"])
    .gte("confirmed_start", startOfArgentinaDay(date))
    .lt("confirmed_start", startOfArgentinaDay(addDays(date, 1)))
    .order("confirmed_start", { ascending: true })
    .returns<Row[]>()

  if (error) return { ok: false, message: "No se pudieron cargar los turnos." }
  const rows = data ?? []
  const header = `*Turnos ${dayTitle(date)}* (${rows.length})`
  if (!rows.length) return { ok: true, count: 0, text: `${header}\n\nNo hay turnos confirmados.` }
  return { ok: true, count: rows.length, text: [header, ...rows.map(block)].join("\n\n") }
}
