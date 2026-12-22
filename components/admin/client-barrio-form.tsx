"use client"

import { setClientBarrio } from "@/app/admin/(panel)/ficha-actions"
import { ActionForm } from "@/components/admin/action-form"
import { BarrioInput } from "@/components/barrio-input"

const inputClass =
  "h-9 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"

const submitClass =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"

export function ClientBarrioForm({ clientId, current }: { clientId: string; current?: string | null }) {
  const inputId = `client-barrio-${clientId}`
  return (
    <details className="group">
      <summary className="cursor-pointer text-xs font-medium text-primary hover:underline">
        {current ? "Cambiar barrio" : "Asignar barrio"}
      </summary>
      <ActionForm action={setClientBarrio} submitLabel="Guardar" submitClassName={submitClass} inline className="mt-2 w-full max-w-md">
        <input type="hidden" name="client_id" value={clientId} />
        <label htmlFor={inputId} className="sr-only">
          Barrio del cliente
        </label>
        <BarrioInput id={inputId} className={inputClass} defaultValue={current ?? ""} />
      </ActionForm>
    </details>
  )
}
