"use server"

import { revalidatePath } from "next/cache"
import { getAdminClient } from "@/lib/admin/auth"

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Stores the barrio Google Maps found for an appointment, only when none was recorded yet. */
export async function saveMapsNeighborhood(appointmentId: string, rawName: string): Promise<{ ok: boolean }> {
  const client = await getAdminClient()
  if (!client) return { ok: false }
  const name = String(rawName ?? "").trim().replace(/\s+/g, " ")
  if (!uuid.test(appointmentId) || name.length < 2 || name.length > 120 || /\d{2,}/.test(name)) return { ok: false }

  const { data, error } = await client
    .from("appointments")
    .update({ neighborhood: name })
    .eq("id", appointmentId)
    .or("neighborhood.is.null,neighborhood.eq.")
    .select("id, client_id")
  if (error || !data?.length) return { ok: false }

  revalidatePath(`/admin/turnos/${appointmentId}`)
  if (data[0].client_id) revalidatePath(`/admin/clientes/${data[0].client_id}`)
  revalidatePath("/admin/clientes")
  return { ok: true }
}
