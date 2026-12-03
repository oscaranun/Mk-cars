"use client"

import { setTurnoBarrio } from "@/app/admin/(panel)/ficha-actions"
import { ActionForm } from "@/components/admin/action-form"
import { BarrioInput } from "@/components/barrio-input"

const inputClass =
  "h-9 min-w-0 flex-1 rounded-full border border-amber-300/30 bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"

const submitClass =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"

export function QuickBarrioForm({ appointmentId, clientName }: { appointmentId: string; clientName: string }) {
  const inputId = `barrio-${appointmentId}`
  return (
    <ActionForm action={setTurnoBarrio} submitLabel="Guardar" submitClassName={submitClass} inline className="w-full">
      <input type="hidden" name="appointment_id" value={appointmentId} />
      <label htmlFor={inputId} className="sr-only">
        Barrio de {clientName}
      </label>
      <BarrioInput id={inputId} className={inputClass} placeholder="Asignar barrio" />
    </ActionForm>
  )
}
