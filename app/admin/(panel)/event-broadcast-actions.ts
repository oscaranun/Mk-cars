"use server"

import { createClient } from "@/lib/supabase/server"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type NeighborhoodClient = {
  id: string
  name: string
  phone: string | null
  neighborhoods: string[]
  lastServiceAt: string | null
  sentAt: string | null
  optedOut: boolean
  promoConsent: boolean
}

export type NeighborhoodSearchResult =
  | { ok: true; variants: { name: string; count: number }[]; clients: NeighborhoodClient[] }
  | { ok: false; message: string }

type SimpleResult = { ok: true } | { ok: false; message: string }

async function session() {
  const supabase = await createClient()
  if (!supabase) return null
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data: isAdmin } = await supabase.rpc("is_admin")
  if (isAdmin !== true) return null
  return { supabase, email: user.email ?? null }
}

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()

const PAGE_SIZE = 1000
const ADDRESS_MATCH_LABEL = "Coincide en la dirección"

type ApptRow = {
  neighborhood: string | null
  address: string | null
  confirmed_start: string | null
  requested_start: string | null
  client: {
    id: string
    full_name: string
    whatsapp: string | null
    whatsapp_opt_out_at: string | null
    marketing_consent: boolean | null
    archived_at: string | null
    is_demo: boolean | null
  } | null
}

export async function searchNeighborhoodClients(eventId: string, query: string): Promise<NeighborhoodSearchResult> {
  const s = await session()
  if (!s) return { ok: false, message: "Sesión vencida. Volvé a ingresar." }
  if (!UUID_RE.test(eventId)) return { ok: false, message: "Flyer inválido." }
  const needle = normalize(String(query).slice(0, 80))
  if (needle.length < 3) return { ok: false, message: "Escribí al menos 3 letras del barrio." }

  // Supabase caps each response at 1000 rows, so page through every appointment.
  const rows: ApptRow[] = []
  for (let from = 0; from < 50_000; from += PAGE_SIZE) {
    const { data, error } = await s.supabase
      .from("appointments")
      .select(
        "neighborhood, address, confirmed_start, requested_start, client:clients(id, full_name, whatsapp, whatsapp_opt_out_at, marketing_consent, archived_at, is_demo)",
      )
      .or("neighborhood.not.is.null,address.not.is.null")
      .order("id")
      .range(from, from + PAGE_SIZE - 1)
    if (error) {
      console.error("[events] neighborhood search failed:", error.code)
      return { ok: false, message: "No se pudo buscar el barrio." }
    }
    rows.push(...((data ?? []) as unknown as ApptRow[]))
    if (!data || data.length < PAGE_SIZE) break
  }
  const { data: sends } = await s.supabase.from("event_whatsapp_sends").select("client_id, sent_at").eq("event_id", eventId)

  const sentByClient = new Map((sends ?? []).map((r) => [r.client_id as string, r.sent_at as string]))
  const variants = new Map<string, number>()
  const byClient = new Map<string, NeighborhoodClient>()

  for (const row of rows) {
    const c = row.client
    if (!c || c.archived_at || c.is_demo) continue
    const neighborhood = row.neighborhood?.trim()
    const address = row.address?.trim()
    let hood: string
    if (neighborhood && normalize(neighborhood).includes(needle)) hood = neighborhood
    else if (address && normalize(address).includes(needle)) hood = ADDRESS_MATCH_LABEL
    else continue
    variants.set(hood, (variants.get(hood) ?? 0) + 1)
    const when = row.confirmed_start ?? row.requested_start
    const existing = byClient.get(c.id)
    if (existing) {
      if (!existing.neighborhoods.includes(hood)) existing.neighborhoods.push(hood)
      if (when && (!existing.lastServiceAt || when > existing.lastServiceAt)) existing.lastServiceAt = when
      continue
    }
    byClient.set(c.id, {
      id: c.id,
      name: c.full_name,
      phone: c.whatsapp?.trim() || null,
      neighborhoods: [hood],
      lastServiceAt: when,
      sentAt: sentByClient.get(c.id) ?? null,
      optedOut: Boolean(c.whatsapp_opt_out_at),
      promoConsent: c.marketing_consent === true,
    })
  }

  // The same person can exist as two client records with the same phone; keep one per number.
  const byPhone = new Map<string, NeighborhoodClient>()
  const clients: NeighborhoodClient[] = []
  for (const client of byClient.values()) {
    const digits = client.phone?.replace(/\D/g, "").slice(-10)
    if (!digits) {
      clients.push(client)
      continue
    }
    const other = byPhone.get(digits)
    if (!other) {
      byPhone.set(digits, client)
      continue
    }
    for (const n of client.neighborhoods) if (!other.neighborhoods.includes(n)) other.neighborhoods.push(n)
    other.sentAt = other.sentAt ?? client.sentAt
    other.optedOut = other.optedOut || client.optedOut
    other.promoConsent = other.promoConsent || client.promoConsent
    if (client.lastServiceAt && (!other.lastServiceAt || client.lastServiceAt > other.lastServiceAt)) {
      other.lastServiceAt = client.lastServiceAt
    }
  }
  clients.push(...byPhone.values())
  clients.sort((a, b) => Number(b.promoConsent) - Number(a.promoConsent) || a.name.localeCompare(b.name, "es"))

  return {
    ok: true,
    variants: [...variants.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    clients,
  }
}

export async function markFlyerSent(eventId: string, clientId: string): Promise<SimpleResult> {
  const s = await session()
  if (!s) return { ok: false, message: "Sesión vencida. Volvé a ingresar." }
  if (!UUID_RE.test(eventId) || !UUID_RE.test(clientId)) return { ok: false, message: "Datos inválidos." }
  const { error } = await s.supabase
    .from("event_whatsapp_sends")
    .upsert({ event_id: eventId, client_id: clientId, sent_by_email: s.email, sent_at: new Date().toISOString() })
  if (error) {
    console.error("[events] mark sent failed:", error.code)
    return { ok: false, message: "No se pudo registrar el envío." }
  }
  return { ok: true }
}

const MAX_BULK = 500

export async function markFlyerSentBulk(eventId: string, clientIds: string[]): Promise<SimpleResult> {
  const s = await session()
  if (!s) return { ok: false, message: "Sesión vencida. Volvé a ingresar." }
  if (!UUID_RE.test(eventId) || !Array.isArray(clientIds)) return { ok: false, message: "Datos inválidos." }
  const ids = [...new Set(clientIds)].filter((id) => typeof id === "string" && UUID_RE.test(id))
  if (ids.length === 0) return { ok: false, message: "No hay clientes marcados." }
  if (ids.length > MAX_BULK) return { ok: false, message: `Máximo ${MAX_BULK} clientes por vez.` }

  const { data: allowed, error: readError } = await s.supabase
    .from("clients")
    .select("id")
    .in("id", ids)
    .is("whatsapp_opt_out_at", null)
  if (readError) {
    console.error("[events] bulk mark read failed:", readError.code)
    return { ok: false, message: "No se pudo registrar el envío." }
  }
  const sentAt = new Date().toISOString()
  const rows = (allowed ?? []).map((c) => ({
    event_id: eventId,
    client_id: c.id as string,
    sent_by_email: s.email,
    sent_at: sentAt,
  }))
  if (rows.length === 0) return { ok: true }
  const { error } = await s.supabase.from("event_whatsapp_sends").upsert(rows)
  if (error) {
    console.error("[events] bulk mark failed:", error.code)
    return { ok: false, message: "No se pudo registrar el envío." }
  }
  return { ok: true }
}

export async function setWhatsappOptOut(clientId: string, optOut: boolean): Promise<SimpleResult> {
  const s = await session()
  if (!s) return { ok: false, message: "Sesión vencida. Volvé a ingresar." }
  if (!UUID_RE.test(clientId)) return { ok: false, message: "Cliente inválido." }
  const { error } = await s.supabase
    .from("clients")
    .update({ whatsapp_opt_out_at: optOut ? new Date().toISOString() : null })
    .eq("id", clientId)
  if (error) {
    console.error("[events] opt-out failed:", error.code)
    return { ok: false, message: "No se pudo guardar la baja." }
  }
  await s.supabase.from("activity_log").insert({
    actor_email: s.email,
    entity: "cliente",
    entity_id: clientId,
    action: optOut ? "baja_avisos_whatsapp" : "alta_avisos_whatsapp",
  })
  return { ok: true }
}
