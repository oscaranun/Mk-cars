"use server"

import { revalidatePath } from "next/cache"
import { getAdminClient } from "@/lib/admin/auth"
import type { ActionState } from "@/app/admin/(panel)/crm-actions"

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const failure = (message: string): ActionState => ({ ok: false, message })
const cleanName = (value: FormDataEntryValue | null) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")

function refresh() {
  revalidatePath("/admin/barrios")
  revalidatePath("/api/barrios")
}

export async function createBarrio(_prev: ActionState, data: FormData): Promise<ActionState> {
  const client = await getAdminClient()
  if (!client) return failure("Sesión vencida o sin permisos de administrador.")
  const name = cleanName(data.get("name"))
  if (name.length < 2 || name.length > 120) return failure("El nombre debe tener entre 2 y 120 caracteres.")
  const { error } = await client.from("barrios").insert({ name })
  if (error) return failure(error.code === "23505" ? "Ese barrio ya está en la lista." : "No se pudo agregar el barrio.")
  refresh()
  return { ok: true, message: `${name} agregado a la lista.` }
}

export async function updateBarrio(_prev: ActionState, data: FormData): Promise<ActionState> {
  const client = await getAdminClient()
  if (!client) return failure("Sesión vencida o sin permisos de administrador.")
  const id = String(data.get("id") ?? "")
  const name = cleanName(data.get("name"))
  if (!uuid.test(id)) return failure("Barrio inválido.")
  if (name.length < 2 || name.length > 120) return failure("El nombre debe tener entre 2 y 120 caracteres.")
  const { error } = await client
    .from("barrios")
    .update({ name, active: data.get("active") === "on" })
    .eq("id", id)
  if (error) return failure(error.code === "23505" ? "Ya hay otro barrio con ese nombre." : "No se pudo guardar.")
  refresh()
  revalidatePath("/admin", "layout")
  return { ok: true, message: "Guardado." }
}

export async function deleteBarrio(_prev: ActionState, data: FormData): Promise<ActionState> {
  const client = await getAdminClient()
  if (!client) return failure("Sesión vencida o sin permisos de administrador.")
  const id = String(data.get("id") ?? "")
  if (!uuid.test(id)) return failure("Barrio inválido.")
  const { error } = await client.from("barrios").delete().eq("id", id)
  if (error) return failure("No se pudo quitar el barrio.")
  refresh()
  return { ok: true, message: "Barrio quitado de la lista." }
}
