import type { SupabaseClient } from "@supabase/supabase-js"
import { formatTime } from "@/lib/admin/format"

type Row = {
  id: string
  contact_name: string | null
  requested_start: string | null
  confirmed_start: string | null
  duration_minutes: number | null
}

const LOOKBACK_MS = 12 * 60 * 60 * 1000
const DEFAULT_DURATION = 90

/**
 * Scheduling is coordinated by hand, so overlaps never block a save.
 * This only describes the clash so the team can decide.
 */
export async function overlapWarning(
  supabase: SupabaseClient,
  appointmentId: string,
  start: string,
  durationMinutes?: number | null,
): Promise<string | null> {
  let duration = durationMinutes
  if (!duration) {
    const { data } = await supabase
      .from("appointments")
      .select("duration_minutes")
      .eq("id", appointmentId)
      .maybeSingle<{ duration_minutes: number | null }>()
    duration = data?.duration_minutes
  }
  const startMs = new Date(start).getTime()
  if (Number.isNaN(startMs)) return null
  const endMs = startMs + (duration || DEFAULT_DURATION) * 60_000

  const from = new Date(startMs - LOOKBACK_MS).toISOString()
  const to = new Date(endMs).toISOString()
  const { data, error } = await supabase
    .from("appointments")
    .select("id, contact_name, requested_start, confirmed_start, duration_minutes")
    .neq("id", appointmentId)
    .neq("status", "cancelado")
    .or(
      `and(confirmed_start.gte.${from},confirmed_start.lt.${to}),and(confirmed_start.is.null,requested_start.gte.${from},requested_start.lt.${to})`,
    )
    .returns<Row[]>()
  if (error) {
    console.error("[admin] overlap check failed:", error.code, error.message)
    return null
  }

  const clashes = (data ?? [])
    .map((row) => {
      const otherStart = row.confirmed_start ?? row.requested_start
      if (!otherStart) return null
      const s = new Date(otherStart).getTime()
      const e = s + (row.duration_minutes || DEFAULT_DURATION) * 60_000
      return s < endMs && e > startMs ? { name: row.contact_name?.trim() || "otro cliente", s, e } : null
    })
    .filter((c): c is { name: string; s: number; e: number } => c !== null)
    .sort((a, b) => a.s - b.s)

  if (clashes.length === 0) return null
  const listed = clashes
    .slice(0, 2)
    .map((c) => `${c.name} (${formatTime(new Date(c.s))}–${formatTime(new Date(c.e))})`)
    .join(" y ")
  const extra = clashes.length > 2 ? ` y ${clashes.length - 2} más` : ""
  return `Ojo: este horario se superpone con ${listed}${extra}. Se guardó igual.`
}
