import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, ChevronRight, MapPin, MapPinOff, Plus, Wallet } from "lucide-react"
import { BookingLinkButton } from "@/components/admin/booking-link-button"
import { DeletedNotice } from "@/components/admin/deleted-notice"
import { DuplicateDeleteButton, ManualDuplicateDeleteButton } from "@/components/admin/duplicate-notice"
import { QuickBarrioForm } from "@/components/admin/quick-barrio-form"
import { TurnosViews } from "@/components/admin/turnos-views"
import { Badge, EmptyState, PageHeader, fieldClass, secondaryButtonClass } from "@/components/admin/ui"
import { WasherScheduleButton } from "@/components/admin/washer-schedule-button"
import { requireAdmin } from "@/lib/admin/auth"
import { findDuplicateIds } from "@/lib/admin/duplicates"
import { formatDateTime, money, todayArgentina } from "@/lib/admin/format"
import { APPOINTMENT_STATUS, PAYMENT_STATUS, appointmentTone, paymentTone } from "@/lib/admin/labels"
import { cn } from "@/lib/utils"
import { resolveZona, zonaLabel } from "@/lib/zona"

export const metadata: Metadata = { title: "Turnos" }

type Row = {
  id: string
  status: string
  payment_status: string | null
  service: string
  requested_start: string | null
  confirmed_start: string | null
  agreed_price: number | null
  client_id: string | null
  contact_name: string | null
  neighborhood: string | null
  address: string | null
  client: { full_name: string; whatsapp: string | null } | null
}

const FILTERS = [
  { key: "", label: "Todos" },
  { key: "solicitado", label: "Solicitados" },
  { key: "confirmado", label: "Confirmados" },
  { key: "reprogramado", label: "Reprogramados" },
  { key: "realizado", label: "Realizados" },
  { key: "cancelado", label: "Cancelados" },
] as const

type SearchParams = Promise<{ estado?: string; q?: string; barrio?: string; pago?: string; eliminada?: string }>

export default async function TurnosPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin()
  const { estado = "", q = "", barrio, pago, eliminada } = await searchParams
  const status = FILTERS.some((f) => f.key === estado) ? estado : ""
  const search = q.trim().slice(0, 60)
  const missingBarrio = barrio === "sin"
  const unpaidOnly = pago === "pendiente"

  let query = supabase
    .from("appointments")
    .select(
      "id, status, payment_status, service, requested_start, confirmed_start, agreed_price, client_id, contact_name, neighborhood, address, client:clients!inner(full_name, whatsapp, is_demo)",
    )
    .eq("client.is_demo", false)
    .order("requested_start", { ascending: false, nullsFirst: false })
    .limit(200)
  if (status) query = query.eq("status", status)
  if (missingBarrio) query = query.or('neighborhood.is.null,neighborhood.eq.""')
  if (unpaidOnly) query = query.neq("status", "cancelado").or("payment_status.is.null,payment_status.in.(pendiente,parcial)")
  const { data } = await query.returns<Row[]>()

  const needle = search.toLowerCase()
  const now = Date.now()
  const all = (data ?? []).map((r) => ({ ...r, start: r.confirmed_start ?? r.requested_start }))
  const duplicateIds = findDuplicateIds(all)
  const rows = all
    .map((r) => ({ ...r, duplicate: duplicateIds.has(r.id) }))
    .filter(
      (r) =>
        !needle ||
        [r.contact_name, r.client?.full_name, r.client?.whatsapp, r.service].some((v) => v?.toLowerCase().includes(needle)),
    )
  const startTime = (r: { start: string | null }) => (r.start ? new Date(r.start).getTime() : Number.NEGATIVE_INFINITY)
  const upcoming = rows.filter((r) => startTime(r) >= now).sort((a, b) => startTime(a) - startTime(b))
  const past = rows.filter((r) => startTime(r) < now).sort((a, b) => startTime(b) - startTime(a))

  const hrefFor = (key: string, onlyMissingBarrio = missingBarrio, onlyUnpaid = unpaidOnly) => {
    const params = new URLSearchParams()
    if (key) params.set("estado", key)
    if (search) params.set("q", search)
    if (onlyMissingBarrio) params.set("barrio", "sin")
    if (onlyUnpaid) params.set("pago", "pendiente")
    const qs = params.toString()
    return qs ? `/admin/turnos?${qs}` : "/admin/turnos"
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Turnos"
        description="Tocá un turno para abrir su ficha: estado, vehículos, pagos y notas en un solo lugar."
        actions={
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
            <Link
              href="/admin/turnos/nuevo"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              <Plus className="size-4" aria-hidden="true" />
              Nuevo turno
            </Link>
            <BookingLinkButton />
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TurnosViews current="lista" />
        <WasherScheduleButton defaultDate={todayArgentina()} showDatePicker />
      </div>

      {eliminada === "1" && <DeletedNotice />}
      {duplicateIds.size > 0 && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span className="text-pretty">
            Hay {duplicateIds.size} turnos marcados como duplicados: mismo cliente, mismo día y horario. Eliminá el que sobra desde la lista.
          </span>
        </p>
      )}

      <div className="flex flex-col gap-3">
        <form method="get" className="flex gap-2">
          {status && <input type="hidden" name="estado" value={status} />}
          {missingBarrio && <input type="hidden" name="barrio" value="sin" />}
          {unpaidOnly && <input type="hidden" name="pago" value="pendiente" />}
          <label htmlFor="q" className="sr-only">
            Buscar
          </label>
          <input id="q" name="q" defaultValue={search} placeholder="Buscar por nombre, WhatsApp o servicio" className={fieldClass} />
          <button type="submit" className={secondaryButtonClass}>
            Buscar
          </button>
        </form>
        <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={hrefFor(f.key)}
              aria-current={status === f.key ? "page" : undefined}
              className={cn(
                "inline-flex min-h-9 items-center rounded-full border px-4 text-sm transition",
                status === f.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </Link>
          ))}
          <span aria-hidden="true" className="mx-1 w-px self-stretch bg-border" />
          <Link
            href={hrefFor(status, !missingBarrio)}
            aria-pressed={missingBarrio}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-4 text-sm transition",
              missingBarrio
                ? "border-amber-300/50 bg-amber-400/15 text-amber-100"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <MapPinOff className="size-4" aria-hidden="true" />
            Sin barrio
          </Link>
          <Link
            href={hrefFor(status, missingBarrio, !unpaidOnly)}
            aria-pressed={unpaidOnly}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-4 text-sm transition",
              unpaidOnly
                ? "border-amber-300/50 bg-amber-400/15 text-amber-100"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Wallet className="size-4" aria-hidden="true" />
            Pendientes de pago
          </Link>
        </nav>
      </div>

      <TurnoList title={`Próximos (${upcoming.length})`} rows={upcoming} />
      <TurnoList title={`Anteriores (${past.length})`} rows={past} />
    </div>
  )
}

function TurnoList({ title, rows }: { title: string; rows: (Row & { start: string | null; duplicate: boolean })[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {rows.length === 0 ? (
        <EmptyState>No hay turnos.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
          {rows.map((r) => {
            const zona = resolveZona(r.neighborhood, r.address)
            return (
            <li key={r.id} className={r.duplicate ? "bg-amber-400/5" : undefined}>
              <div className="flex items-center">
              <Link href={`/admin/turnos/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-4 transition hover:bg-surface/60">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{r.contact_name || r.client?.full_name}</span>
                    {r.duplicate && <Badge tone="warning">Duplicado</Badge>}
                    <Badge tone={appointmentTone(r.status)}>{APPOINTMENT_STATUS[r.status] ?? r.status}</Badge>
                    <Badge tone={paymentTone(r.payment_status ?? "pendiente")}>
                      {PAYMENT_STATUS[r.payment_status ?? "pendiente"] ?? r.payment_status}
                    </Badge>
                  </div>
                  <span className="truncate text-sm text-muted-foreground">
                    {r.start ? formatDateTime(r.start) : "Sin fecha"} · {r.service}
                    {r.agreed_price ? ` · ${money(r.agreed_price)}` : ""}
                  </span>
                  {r.address?.trim() && <span className="truncate text-sm text-muted-foreground">{r.address}</span>}
                  {zona && (
                    <span className="flex items-center gap-1.5 text-sm text-electric">
                      <MapPin className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{zonaLabel(zona)}</span>
                    </span>
                  )}
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
              {!r.duplicate && (r.payment_status ?? "pendiente") === "pendiente" && (
                <div className="pr-2">
                  <ManualDuplicateDeleteButton appointmentId={r.id} clientName={r.contact_name || r.client?.full_name || "este cliente"} />
                </div>
              )}
              </div>
              {!zona && (
                <div className="flex items-center gap-2 border-t border-border px-4 py-2">
                  <MapPinOff className="size-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <QuickBarrioForm appointmentId={r.id} clientName={r.contact_name || r.client?.full_name || "este turno"} />
                </div>
              )}
              {r.duplicate && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-300/20 px-4 py-2">
                  <span className="text-xs text-amber-200">Mismo cliente y horario que otro turno</span>
                  <DuplicateDeleteButton appointmentId={r.id} />
                </div>
              )}
            </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
