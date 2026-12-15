import Link from "next/link"
import { Download, Pencil, Plus, Search, X } from "lucide-react"
import { deleteFinanceConcept, deleteFinanceEntry, saveFinanceConcept } from "@/app/admin/(panel)/ficha-actions"
import { ActionForm } from "@/components/admin/action-form"
import { FinanceEditForm } from "@/components/admin/ficha/finance-edit-form"
import { FinanceForm, type FinanceConcept } from "@/components/admin/ficha/finance-form"
import { Card, EmptyState, PageHeader, SectionTitle, Stat, fieldClass, secondaryButtonClass } from "@/components/admin/ui"
import { requireAdmin } from "@/lib/admin/auth"
import { FinancePeriodSelector, FinancePeriodSummary, periodQuery } from "@/components/admin/finance-period"
import { addDays, formatDate, money, startOfArgentinaDay, todayArgentina } from "@/lib/admin/format"
import { PAYMENT_METHOD } from "@/lib/admin/labels"
import {
  DEFAULT_START,
  periodOptions,
  previousPeriod,
  resolvePeriod,
  summarizePeriod,
  type Period,
  type PeriodSummary,
} from "@/lib/cashflow/period"
import { buildRealFlow } from "@/lib/cashflow/real"
import { loadCashflowConfig, loadCashflowData } from "@/lib/cashflow/server"

export const metadata = { title: "Finanzas" }

type Movement = {
  key: string
  id: string
  type: "ingreso" | "gasto"
  source: "turno" | "manual"
  date: string
  day: string
  concept: string
  subconcept: string | null
  notes: string | null
  amount: number
  method: string | null
}

type Filters = {
  modo?: string
  n?: string
  periodo?: string
  mes?: string
  desde?: string
  hasta?: string
  q?: string
  tipo?: string
  concepto?: string
  sub?: string
}

const SIN_SUB = "__sin"

type PeriodReport =
  | { ok: true; summary: PeriodSummary; previous: PeriodSummary | null; previousLabel: string }
  | { ok: false; message: string }

/** Same engine as Flujo de fondos: classified movements + job counts, filtered by the same period. */
async function loadPeriodContext(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], today: string) {
  try {
    const [settings, data] = await Promise.all([loadCashflowConfig(supabase), loadCashflowData(supabase, today)])
    if (!settings) return { ok: false as const, message: "Falta la configuración del flujo de fondos para calcular saldos e inversiones." }
    const flow = buildRealFlow(settings.config, data, today)
    return { ok: true as const, flow, data, opening: settings.config.actual.openingCash, start: flow.firstDate ?? DEFAULT_START }
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "No se pudieron calcular los indicadores." }
  }
}

function periodReport(context: Awaited<ReturnType<typeof loadPeriodContext>>, period: Period): PeriodReport {
  if (!context.ok) return context
  try {
    const prev = previousPeriod(period, context.start)
    return {
      ok: true,
      summary: summarizePeriod(context.flow, context.data, period, context.opening),
      previous: prev ? summarizePeriod(context.flow, context.data, prev, context.opening) : null,
      previousLabel: prev?.label ?? "",
    }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "No se pudieron calcular los indicadores." }
  }
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

export default async function FinanzasPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const today = todayArgentina()
  const context = await loadPeriodContext(supabase, today)
  const start = context.ok ? context.start : DEFAULT_START
  const period = resolvePeriod(params, today, start)
  const options = periodOptions(start, today)
  const report = periodReport(context, period)
  const from = period.from
  const to = addDays(period.to, 1)
  const q = (params.q ?? "").slice(0, 120)
  const tipo = params.tipo === "ingreso" || params.tipo === "gasto" ? params.tipo : ""
  const conceptFilter = (params.concepto ?? "").slice(0, 60)
  const subFilter = (params.sub ?? "").slice(0, 60)
  const keep = { q: q || undefined, tipo: tipo || undefined, concepto: conceptFilter || undefined, sub: subFilter || undefined }
  const periodParams = periodQuery(period)

  const [concepts, payments, others, expenses, scheduled] = await Promise.all([
    supabase.from("finance_concepts").select("id, kind, name").order("name"),
    supabase
      .from("payments")
      .select("id, amount, method, paid_at, kind, appointment:appointments(service, contact_name, client:clients(full_name))")
      .is("voided_at", null)
      .gte("paid_at", startOfArgentinaDay(from))
      .lt("paid_at", startOfArgentinaDay(to))
      .limit(5000),
    supabase
      .from("other_incomes")
      .select("id, received_on, concept, subconcept, notes, amount, method")
      .gte("received_on", from)
      .lt("received_on", to)
      .limit(5000),
    supabase
      .from("expenses")
      .select("id, spent_on, category, description, subconcept, notes, amount, method")
      .is("voided_at", null)
      .gte("spent_on", from)
      .lt("spent_on", to)
      .limit(5000),
    supabase
      .from("expenses")
      .select("id, amount")
      .is("voided_at", null)
      .eq("is_demo", false)
      .gt("spent_on", today)
      .limit(1000),
  ])

  const payable = (scheduled.data ?? []).reduce((s, e) => s + Number(e.amount), 0)

  type PaymentRow = {
    id: string
    amount: number
    method: string
    paid_at: string
    kind: string | null
    appointment: { service: string; contact_name: string | null; client: { full_name: string } | null } | null
  }

  const all: Movement[] = [
    ...((payments.data ?? []) as unknown as PaymentRow[]).map((p) => ({
      key: `p-${p.id}`,
      id: p.id,
      type: "ingreso" as const,
      source: "turno" as const,
      date: p.paid_at,
      day: p.paid_at.slice(0, 10),
      concept: "Cobro de turno",
      subconcept: p.kind === "servicio" ? "Servicio" : "Adicional",
      notes: p.appointment?.contact_name || p.appointment?.client?.full_name || null,
      amount: Number(p.amount),
      method: p.method,
    })),
    ...(others.data ?? []).map((o) => ({
      key: `o-${o.id}`,
      id: o.id,
      type: "ingreso" as const,
      source: "manual" as const,
      date: `${o.received_on}T12:00:00-03:00`,
      day: o.received_on,
      concept: o.concept,
      subconcept: o.subconcept,
      notes: o.notes,
      amount: Number(o.amount),
      method: o.method,
    })),
    ...(expenses.data ?? []).map((e) => ({
      key: `e-${e.id}`,
      id: e.id,
      type: "gasto" as const,
      source: "manual" as const,
      date: `${e.spent_on}T12:00:00-03:00`,
      day: e.spent_on,
      concept: e.description || e.category,
      subconcept: e.subconcept,
      notes: e.notes,
      amount: Number(e.amount),
      method: e.method,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  const terms = q
    .split(/[+,]/)
    .map((t) => normalize(t.trim()))
    .filter(Boolean)
  const movements = all.filter((m) => {
    if (tipo && m.type !== tipo) return false
    if (conceptFilter && m.concept !== conceptFilter) return false
    if (subFilter === SIN_SUB ? m.subconcept : subFilter && m.subconcept !== subFilter) return false
    if (terms.length === 0) return true
    const haystack = normalize([m.concept, m.subconcept, m.notes].filter(Boolean).join(" "))
    return terms.every((t) => haystack.includes(t))
  })

  const filtered = Boolean(q || tipo || conceptFilter || subFilter)
  const income = movements.filter((m) => m.type === "ingreso").reduce((s, m) => s + m.amount, 0)
  const spent = movements.filter((m) => m.type === "gasto").reduce((s, m) => s + m.amount, 0)
  const conceptList = (concepts.data ?? []) as FinanceConcept[]
  const pendingSub = all.filter((m) => m.source === "manual" && !m.subconcept).length

  const breakdown = Object.values(
    movements.reduce<Record<string, { type: Movement["type"]; concept: string; sub: string; count: number; total: number }>>(
      (acc, m) => {
        const sub = m.subconcept || "Sin subconcepto"
        const key = `${m.type}|${m.concept}|${sub}`
        acc[key] ??= { type: m.type, concept: m.concept, sub, count: 0, total: 0 }
        acc[key].count += 1
        acc[key].total += m.amount
        return acc
      },
      {},
    ),
  ).sort((a, b) => b.total - a.total)

  const conceptOptions = [...new Set(all.map((m) => m.concept))].sort((a, b) => a.localeCompare(b))
  const subOptions = [...new Set(all.map((m) => m.subconcept).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b))
  const periodLabel = "del período"
  const periodHref = (extra: Record<string, string> = {}) => `?${new URLSearchParams({ ...periodParams, ...extra })}`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Finanzas"
        description="Cada gasto o ingreso lleva concepto y subconcepto para poder sumar por persona y por motivo."
      />

      <Card className="flex flex-col gap-4">
        <SectionTitle>Período</SectionTitle>
        <FinancePeriodSelector period={period} today={today} keep={keep} start={start} options={options} />
        {report.ok ? (
          <FinancePeriodSummary
            summary={report.summary}
            previous={report.previous}
            previousLabel={report.previousLabel}
            payable={payable}
            payableCount={scheduled.data?.length ?? 0}
          />
        ) : (
          <p role="alert" className="rounded-2xl border border-red-400/40 p-4 text-sm text-red-200">
            {report.message}
          </p>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <SectionTitle>Buscar movimientos</SectionTitle>
        <form method="get" role="search" className="flex flex-col gap-3">
          {Object.entries(periodParams).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="q" className="sr-only">
              Buscar movimientos
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Buscar: Rodrigo Aguilera + honorarios"
              className={`${fieldClass} pl-9`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <label htmlFor="tipo" className="text-xs text-muted-foreground">
                Tipo
              </label>
              <select id="tipo" name="tipo" defaultValue={tipo} className={fieldClass}>
                <option value="">Todos</option>
                <option value="gasto">Gastos</option>
                <option value="ingreso">Ingresos</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="concepto" className="text-xs text-muted-foreground">
                Concepto
              </label>
              <select id="concepto" name="concepto" defaultValue={conceptFilter} className={fieldClass}>
                <option value="">Todos</option>
                {conceptOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="sub" className="text-xs text-muted-foreground">
                Subconcepto
              </label>
              <select id="sub" name="sub" defaultValue={subFilter} className={fieldClass}>
                <option value="">Todos</option>
                {subOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value={SIN_SUB}>Sin subconcepto</option>
              </select>
            </div>
            <div className="col-span-2 flex items-end gap-2 sm:col-span-4">
              <button type="submit" className={`${secondaryButtonClass} min-h-11 flex-1`}>
                Filtrar
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {filtered && (
              <Link href={periodHref()} className="text-muted-foreground underline-offset-4 hover:underline">
                Limpiar filtros
              </Link>
            )}
            {pendingSub > 0 && (
              <Link
                href={periodHref({ sub: SIN_SUB })}
                className="text-amber-300 underline-offset-4 hover:underline"
              >
                {pendingSub} sin subconcepto para revisar
              </Link>
            )}
          </div>
        </form>

        {filtered && (
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Ingresos (filtrado)" value={money(income)} />
            <Stat label="Gastos (filtrado)" value={money(spent)} />
          </dl>
        )}

        {breakdown.length > 0 && (
          <details className="group rounded-xl border border-border" open={filtered}>
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">
              Detalle por concepto y subconcepto ({breakdown.length})
            </summary>
            <div className="overflow-x-auto px-4 pb-3">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 font-medium">Concepto</th>
                    <th className="py-2 font-medium">Subconcepto</th>
                    <th className="py-2 text-right font-medium">Cant.</th>
                    <th className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {breakdown.map((b) => (
                    <tr key={`${b.type}|${b.concept}|${b.sub}`}>
                      <td className="py-2">{b.concept}</td>
                      <td className="py-2 text-muted-foreground">{b.sub}</td>
                      <td className="py-2 text-right tabular-nums">{b.count}</td>
                      <td className={`py-2 text-right font-semibold tabular-nums ${b.type === "gasto" ? "text-red-200" : "text-emerald-300"}`}>
                        {b.type === "gasto" ? "−" : "+"}
                        {money(b.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </Card>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <SectionTitle>Exportar informe a Excel</SectionTitle>
          <p className="text-sm text-muted-foreground text-pretty">
            Elegí cualquier rango de fechas. El archivo incluye un resumen, todos los movimientos con categoría,
            subconcepto, cliente, medio de pago e importes, y totales por concepto.
          </p>
        </div>
        <form method="get" action="/admin/exportar/finanzas" className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <div className="flex flex-col gap-1">
            <label htmlFor="exp-desde" className="text-xs text-muted-foreground">
              Desde
            </label>
            <input
              id="exp-desde"
              name="desde"
              type="date"
              required
              defaultValue={from}
              className={fieldClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="exp-hasta" className="text-xs text-muted-foreground">
              Hasta
            </label>
            <input id="exp-hasta" name="hasta" type="date" required defaultValue={today} className={fieldClass} />
          </div>
          <div className="col-span-2 flex items-end sm:col-span-1">
            <button type="submit" className={`${secondaryButtonClass} min-h-11 w-full gap-2`}>
              <Download className="size-4" aria-hidden="true" />
              Descargar Excel
            </button>
          </div>
        </form>
      </Card>

      <Card className="flex flex-col gap-4">
        <SectionTitle>Cargar movimiento</SectionTitle>
        <FinanceForm concepts={conceptList} today={today} />
        <details className="group border-t border-border pt-3">
          <summary className="ml-auto flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:bg-surface hover:text-foreground [&::-webkit-details-marker]:hidden">
            <Plus className="size-3.5 transition-transform group-open:rotate-45" aria-hidden="true" />
            <span className="group-open:hidden">Agregar conceptos</span>
            <span className="hidden group-open:inline">Cerrar conceptos</span>
          </summary>
          <div className="mt-3 flex flex-col gap-4 rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold">Predeterminados</h3>
            {(
              [
                ["gasto", "Conceptos de gasto"],
                ["ingreso", "Conceptos de ingreso"],
                ["subconcepto", "Subconceptos (gastos e ingresos)"],
              ] as const
            ).map(([k, title]) => (
              <div key={k} className="flex flex-col gap-2">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h3>
                <ul className="flex flex-wrap gap-2">
                  {conceptList
                    .filter((c) => c.kind === k)
                    .map((c) => (
                      <li key={c.id} className="flex items-center gap-1 rounded-full border border-border bg-surface py-1 pl-3 pr-1 text-sm">
                        {c.name}
                        <ActionForm
                          action={deleteFinanceConcept}
                          inline
                          confirmText={`¿Quitar "${c.name}" de los predeterminados?`}
                          submitLabel={
                            <>
                              <X className="size-3.5" aria-hidden="true" />
                              <span className="sr-only">Quitar {c.name}</span>
                            </>
                          }
                          submitClassName="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-red-500/20 hover:text-red-200"
                        >
                          <input type="hidden" name="id" value={c.id} />
                        </ActionForm>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            <ActionForm action={saveFinanceConcept} inline submitLabel="Agregar" submitClassName={`${secondaryButtonClass} min-h-11`} resetOnSuccess>
              <label htmlFor="c-kind" className="sr-only">
                Tipo
              </label>
              <select id="c-kind" name="kind" defaultValue="gasto" className={`${fieldClass} w-auto`}>
                <option value="gasto">Concepto de gasto</option>
                <option value="ingreso">Concepto de ingreso</option>
                <option value="subconcepto">Subconcepto</option>
              </select>
              <label htmlFor="c-name" className="sr-only">
                Nombre
              </label>
              <input id="c-name" name="name" required placeholder="Nuevo nombre" className={`${fieldClass} min-w-0 flex-1`} />
            </ActionForm>
          </div>
        </details>
      </Card>

      <Card className="flex flex-col gap-4">
        <SectionTitle>
          Movimientos {periodLabel} ({movements.length}
          {filtered ? ` de ${all.length}` : ""})
        </SectionTitle>
        {movements.length === 0 ? (
          <EmptyState>{filtered ? "No hay movimientos con esos filtros." : "No hay movimientos en este período."}</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {movements.map((m) => (
              <li key={m.key} className="py-3">
                <div className="flex items-center gap-3">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">
                      {m.concept}
                      {m.subconcept ? (
                        <span className="text-muted-foreground"> · {m.subconcept}</span>
                      ) : (
                        <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">sin subconcepto</span>
                      )}
                    </span>
                    {m.notes && <span className="truncate text-xs text-muted-foreground">{m.notes}</span>}
                    <span className="text-xs text-muted-foreground">
                      {formatDate(m.date)}
                      {m.method ? ` · ${PAYMENT_METHOD[m.method] ?? m.method}` : ""}
                      {m.source === "turno" ? " · automático" : ""}
                    </span>
                  </div>
                  <span className={`text-sm font-semibold tabular-nums ${m.type === "gasto" ? "text-red-200" : "text-emerald-300"}`}>
                    {m.type === "gasto" ? "−" : "+"}
                    {money(m.amount)}
                  </span>
                  {m.source === "manual" && (
                    <ActionForm
                      action={deleteFinanceEntry}
                      inline
                      confirmText="¿Borrar este movimiento?"
                      submitLabel={
                        <>
                          <X className="size-4" aria-hidden="true" />
                          <span className="sr-only">Borrar</span>
                        </>
                      }
                      submitClassName="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-red-500/20 hover:text-red-200"
                    >
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="kind" value={m.type} />
                    </ActionForm>
                  )}
                </div>
                {m.source === "manual" && (
                  <details className="mt-2">
                    <summary className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 text-xs text-electric">
                      <Pencil className="size-3.5" aria-hidden="true" />
                      Editar concepto
                    </summary>
                    <div className="mt-3 rounded-xl border border-border p-3">
                      <FinanceEditForm entry={m} concepts={conceptList} today={today} />
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
