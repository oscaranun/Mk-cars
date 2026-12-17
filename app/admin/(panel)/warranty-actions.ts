"use server"

import { revalidatePath } from "next/cache"
import { getAdminClient } from "@/lib/admin/auth"
import { isValidDate, isValidTime } from "@/lib/admin/format"
import { toArgentinaTimestamp } from "@/lib/booking"
import type { ActionState } from "./crm-actions"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MODES = ["local", "domicilio"] as const

const fail = (message: string): ActionState => ({ ok: false, message })
const text = (data: FormData, key: string, max: number) => String(data.get(key) ?? "").trim().slice(0, max)

export async function claimRainWarranty(_prev: ActionState, data: FormData): Promise<ActionState> {
  const supabase = await getAdminClient()
  if (!supabase) return fail("Sesión vencida. Volvé a ingresar.")

  const source = text(data, "appointment_id", 36)
  if (!UUID_RE.test(source)) return fail("Turno inválido.")
  const mode = text(data, "mode", 12) as (typeof MODES)[number]
  if (!MODES.includes(mode)) return fail("Elegí dónde se hace el repaso.")
  if (data.get("rain_confirmed") !== "on") return fail("Confirmá que llovió en la zona del cliente.")
  const date = text(data, "date", 10)
  const time = text(data, "time", 5)
  if (!isValidDate(date) || !isValidTime(time)) return fail("Indicá fecha y hora del repaso.")

  const { error } = await supabase.rpc("admin_claim_rain_warranty", {
    p_source: source,
    p_mode: mode,
    p_start: toArgentinaTimestamp(date, time),
    p_rain_confirmed: true,
    p_exception: text(data, "exception", 300) || null,
  })
  if (error) {
    console.error("[warranty] claim failed:", error.code, error.message)
    if (error.code === "P0001" || error.code === "22023") return fail(error.message)
    if (error.code === "23505") return fail("Este lavado ya usó su Garantía Lluvia.")
    if (error.code === "42501") return fail("No tenés permisos para esta acción.")
    return fail("No se pudo registrar la garantía.")
  }

  revalidatePath("/admin", "layout")
  return { ok: true, message: "Repaso de Garantía Lluvia agendado." }
}
