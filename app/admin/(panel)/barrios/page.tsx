import type { Metadata } from "next"
import { requireAdmin } from "@/lib/admin/auth"
import { ActionForm } from "@/components/admin/action-form"
import {
  Badge,
  Card,
  EmptyState,
  Field,
  PageHeader,
  SectionTitle,
  dangerButtonClass,
  fieldClass,
  secondaryButtonClass,
} from "@/components/admin/ui"
import { createBarrio, deleteBarrio, updateBarrio } from "./actions"

export const metadata: Metadata = { title: "Barrios" }

type Barrio = { id: string; name: string; active: boolean }

function BarrioRow({ barrio, count }: { barrio: Barrio; count: number }) {
  const inputId = `barrio-${barrio.id}`
  return (
    <li className="flex flex-col gap-3 border-b border-border/60 py-4 last:border-b-0 md:flex-row md:items-end">
      <ActionForm action={updateBarrio} submitLabel="Guardar" submitClassName={secondaryButtonClass} inline className="flex-1">
        <input type="hidden" name="id" value={barrio.id} />
        <label htmlFor={inputId} className="sr-only">
          Nombre del barrio
        </label>
        <input
          id={inputId}
          name="name"
          defaultValue={barrio.name}
          minLength={2}
          maxLength={120}
          required
          className={`${fieldClass} min-w-48 flex-1`}
        />
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={barrio.active} />
          Visible en la reserva
        </label>
      </ActionForm>
      <div className="flex items-center gap-2">
        <Badge tone={barrio.active ? "success" : "neutral"}>{barrio.active ? "Activo" : "Oculto"}</Badge>
        <Badge>
          {count} {count === 1 ? "turno" : "turnos"}
        </Badge>
        <ActionForm
          action={deleteBarrio}
          submitLabel="Quitar"
          submitClassName={dangerButtonClass}
          inline
          confirmText={`¿Quitar ${barrio.name} de la lista? Los turnos ya guardados conservan el barrio escrito.`}
        >
          <input type="hidden" name="id" value={barrio.id} />
        </ActionForm>
      </div>
    </li>
  )
}

export default async function BarriosPage() {
  const { supabase, isAdmin } = await requireAdmin()
  if (!isAdmin) return null
  const [barrios, counts] = await Promise.all([
    supabase.from("barrios").select("id, name, active").order("name").returns<Barrio[]>(),
    supabase.rpc("barrio_appointment_counts"),
  ])
  const countRows = (counts.data ?? []) as { barrio_id: string; appointments: number | string }[]
  const countById = new Map<string, number>(countRows.map((c) => [c.barrio_id, Number(c.appointments)]))
  const list = barrios.data ?? []
  const activeCount = list.filter((b) => b.active).length

  return (
    <>
      <PageHeader
        title="Barrios"
        description="La lista que el cliente ve al reservar. Si alguien escribe un barrio de la lista con otras mayúsculas o sin tildes, se guarda con este nombre."
      />
      <Card className="flex flex-col gap-4">
        <SectionTitle>Agregar barrio</SectionTitle>
        <ActionForm action={createBarrio} submitLabel="Agregar" resetOnSuccess inline>
          <Field label="Nombre" htmlFor="new-barrio" className="min-w-48 flex-1">
            <input id="new-barrio" name="name" minLength={2} maxLength={120} required className={fieldClass} />
          </Field>
        </ActionForm>
      </Card>
      <Card className="flex flex-col gap-2">
        <SectionTitle aside={<span className="text-sm text-muted-foreground">{activeCount} visibles de {list.length}</span>}>
          Lista de barrios
        </SectionTitle>
        <p className="text-sm text-muted-foreground text-pretty">
          Al renombrar un barrio, los turnos guardados con el nombre anterior pasan al nuevo. Ocultalo en lugar de
          quitarlo si querés dejar de mostrarlo sin perder el registro.
        </p>
        {barrios.error ? (
          <EmptyState>No se pudo cargar la lista de barrios.</EmptyState>
        ) : list.length ? (
          <ul className="flex flex-col">
            {list.map((b) => (
              <BarrioRow key={b.id} barrio={b} count={countById.get(b.id) ?? 0} />
            ))}
          </ul>
        ) : (
          <EmptyState>Todavía no hay barrios en la lista.</EmptyState>
        )}
      </Card>
    </>
  )
}
