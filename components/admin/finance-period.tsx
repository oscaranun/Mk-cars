import Link from "next/link"
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react"
import { Stat, fieldClass, secondaryButtonClass } from "@/components/admin/ui"
import { money } from "@/lib/admin/format"
import {
  OPERATIONS_START,
  nextPeriod,
  operatingPeriodOptions,
  percentChange,
  previousPeriod,
  type Period,
  type PeriodMode,
  type PeriodSummary,
} from "@/lib/cashflow/period"

const MODES: { mode: PeriodMode; label: string }[] = [
  { mode: "operativo", label: "Mes operativo" },
  { mode: "calendario", label: "Mes calendario" },
  { mode: "personalizado", label: "Personalizado" },
]

export function periodQuery(period: Period): Record<string, string> {
  if (period.mode === "operativo") return { modo: "operativo", periodo: period.key }
  if (period.mode === "calendario") return { modo: "calendario", mes: period.key }
  return { modo: "personalizado", desde: period.from, hasta: period.to }
}

function href(base: Record<string, string | undefined>, extra: Record<string, string>) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries({ ...base, ...extra })) if (v) params.set(k, v)
  return `?${params.toString()}`
}

const percent = (value: number | null) =>
  value === null ? "—" : `${(value * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`

function Variation({ current, previous, inverse = false }: { current: number; previous: number; inverse?: boolean }) {
  const change = percentChange(current, previous)
  if (change === null) return <span className="text-xs text-muted-foreground">sin base previa</span>
  const good = inverse ? change <= 0 : change >= 0
  const Icon = change >= 0 ? TrendingUp : TrendingDown
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${good ? "text-emerald-300" : "text-red-200"}`}>
      <Icon className="size-3.5" aria-hidden="true" />
      {change > 0 ? "+" : ""}
      {percent(change)}
    </span>
  )
}

export function FinancePeriodSelector({
  period,
  today,
  keep,
}: {
  period: Period
  today: string
  keep: Record<string, string | undefined>
}) {
  const prev = previousPeriod(period)
  const next = nextPeriod(period)
  const nextAllowed = next && next.from <= today
  const prevAllowed = prev.to >= "2026-01-01"
  const options = operatingPeriodOptions(today)

  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Modalidad del período" className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-1">
        {MODES.map(({ mode, label }) => {
          const active = mode === period.mode
          const target: Record<string, string> =
            mode === "operativo"
              ? { modo: "operativo" }
              : mode === "calendario"
                ? { modo: "calendario", mes: period.to.slice(0, 7) }
                : { modo: "personalizado", desde: period.from, hasta: period.to }
          return (
            <Link
              key={mode}
              href={href(keep, target)}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center rounded-xl px-2 text-center text-xs font-medium leading-tight sm:text-sm ${
                active ? "bg-electric text-background" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          )
        })}
      </nav>

      {period.mode === "personalizado" ? (
        <form method="get" className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input type="hidden" name="modo" value="personalizado" />
          {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          <div className="flex flex-col gap-1">
            <label htmlFor="desde" className="text-xs text-muted-foreground">
              Desde
            </label>
            <input id="desde" name="desde" type="date" defaultValue={period.from} max={today} className={fieldClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="hasta" className="text-xs text-muted-foreground">
              Hasta
            </label>
            <input id="hasta" name="hasta" type="date" defaultValue={period.to} className={fieldClass} />
          </div>
          <button type="submit" className={`${secondaryButtonClass} col-span-2 min-h-11 self-end sm:col-span-1`}>
            Aplicar
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          {prevAllowed ? (
            <Link
              href={href(keep, periodQuery(prev))}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border hover:bg-surface"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
              <span className="sr-only">Período anterior</span>
            </Link>
          ) : (
            <span className="size-11 shrink-0" />
          )}
          {period.mode === "operativo" ? (
            <form method="get" className="flex min-w-0 flex-1 gap-2">
              <input type="hidden" name="modo" value="operativo" />
              {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
              <label htmlFor="periodo" className="sr-only">
                Mes operativo
              </label>
              <select id="periodo" name="periodo" defaultValue={period.key} className={`${fieldClass} min-w-0`}>
                {!options.some((p) => p.key === period.key) && <option value={period.key}>{period.label}</option>}
                {options.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
              <button type="submit" className={`${secondaryButtonClass} min-h-11`}>
                Ver
              </button>
            </form>
          ) : (
            <form method="get" className="flex min-w-0 flex-1 gap-2">
              <input type="hidden" name="modo" value="calendario" />
              {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
              <label htmlFor="mes" className="sr-only">
                Mes calendario
              </label>
              <input id="mes" name="mes" type="month" defaultValue={period.key} className={fieldClass} />
              <button type="submit" className={`${secondaryButtonClass} min-h-11`}>
                Ver
              </button>
            </form>
          )}
          {nextAllowed ? (
            <Link
              href={href(keep, periodQuery(next))}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border hover:bg-surface"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
              <span className="sr-only">Período siguiente</span>
            </Link>
          ) : (
            <span className="size-11 shrink-0" />
          )}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {period.label}
        {period.mode === "operativo" ? " · del día 5 al 4 del mes siguiente" : ""}
        {period.to > today ? " · período en curso" : ""}
        {" · "}
        <Link
          href={href(keep, { modo: "personalizado", desde: OPERATIONS_START, hasta: today })}
          className="text-electric underline-offset-4 hover:underline"
        >
          Desde el inicio de operaciones
        </Link>
      </p>
    </div>
  )
}

export function FinancePeriodSummary({
  summary,
  previous,
  previousLabel,
  receivable,
  receivableCount,
  payable,
  payableCount,
}: {
  summary: PeriodSummary
  previous: PeriodSummary | null
  previousLabel: string
  receivable: number
  receivableCount: number
  payable: number
  payableCount: number
}) {
  const s = summary
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="fp-result" className="flex flex-col gap-3">
        <h3 id="fp-result" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Resultado del período
        </h3>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Ingresos cobrados" value={money(s.serviceIncome + s.otherIncome)} hint={s.capital ? `+ ${money(s.capital)} de aportes` : undefined} />
          <Stat label="Gastos operativos pagados" value={money(s.operatingExpense)} />
          <Stat label="Rentabilidad operativa" value={money(s.operatingNet)} hint={`Margen ${percent(s.margin)}`} />
          <Stat label="Flujo de fondos neto" value={money(s.net)} hint="Incluye inversiones, aportes y retiros" />
        </dl>
      </section>

      <section aria-labelledby="fp-ops" className="flex flex-col gap-3">
        <h3 id="fp-ops" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Operación y gastos
        </h3>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Vehículos lavados" value={s.washes.toLocaleString("es-AR")} />
          <Stat label="Ticket promedio" value={s.ticket === null ? "—" : money(s.ticket)} />
          <Stat label="Comisiones de empleados" value={money(s.commissions)} />
          <Stat label="Gastos fijos" value={money(s.fixed)} />
          <Stat label="Gastos variables" value={money(s.variable)} hint="Insumos, combustible y otros" />
          <Stat label="Egresos pagados (total)" value={money(s.expense)} />
          <Stat label="Saldo inicial de caja" value={money(s.openingCash)} />
          <Stat label="Saldo final de caja" value={money(s.closingCash)} />
        </dl>
        <dl className="flex flex-col gap-1 rounded-3xl border border-electric bg-card p-4 shadow-soft">
          <dt className="text-xs font-medium text-electric">Saldo en cuenta (sin inversión inicial)</dt>
          <dd className="text-3xl font-semibold tabular-nums tracking-tight">{money(s.accountCash)}</dd>
          <dd className="text-xs leading-relaxed text-muted-foreground">
            Saldo final de caja {money(s.closingCash)} + inversión inicial en equipamiento{" "}
            {money(s.initialInvestedToDate)}
          </dd>
          <dd className="mt-2 grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Lemon</span>
              <span className="text-lg font-semibold tabular-nums">{money(s.accountByMethod.lemon)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Galicia (transferencia)</span>
              <span className="text-lg font-semibold tabular-nums">{money(s.accountByMethod.transfer)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Efectivo</span>
              <span className="text-lg font-semibold tabular-nums">{money(s.accountByMethod.cash)}</span>
            </div>
            {s.accountByMethod.other !== 0 && (
              <div className="col-span-2 flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Sin medio de pago (saldo inicial o ajustes)</span>
                <span className="text-sm font-semibold tabular-nums">{money(s.accountByMethod.other)}</span>
              </div>
            )}
          </dd>
        </dl>
      </section>

      <section aria-labelledby="fp-inv" className="flex flex-col gap-3 rounded-2xl border border-border p-4">
        <h3 id="fp-inv" className="text-sm font-semibold">
          Inversiones (fuera de los gastos operativos)
        </h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Inversión inicial en el período</dt>
            <dd className="font-semibold tabular-nums">{money(s.initialInvestment)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Nuevas inversiones en equipamiento</dt>
            <dd className="font-semibold tabular-nums">{money(s.newInvestment)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Invertido acumulado al cierre</dt>
            <dd className="font-semibold tabular-nums">{money(s.investedToDate)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Retorno acumulado al cierre</dt>
            <dd className="font-semibold tabular-nums">{percent(s.roi)}</dd>
            <dd className="text-xs text-muted-foreground">Recuperado {money(s.recoveredToDate)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="fp-pending" className="flex flex-col gap-3">
        <h3 id="fp-pending" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Pendientes (no incluidos en el flujo)
        </h3>
        <dl className="grid grid-cols-2 gap-3">
          <Stat
            label="Pendiente de cobro"
            value={money(receivable)}
            hint={`${receivableCount} turno${receivableCount === 1 ? "" : "s"} realizado${receivableCount === 1 ? "" : "s"} sin cobrar`}
          />
          <Stat
            label="Pendiente de pago"
            value={money(payable)}
            hint={`${payableCount} gasto${payableCount === 1 ? "" : "s"} con fecha de pago futura`}
          />
        </dl>
      </section>

      {previous && (
        <section aria-labelledby="fp-compare" className="flex flex-col gap-3 rounded-2xl border border-border p-4">
          <h3 id="fp-compare" className="text-sm font-semibold">
            Comparación con el período anterior
            <span className="block text-xs font-normal text-muted-foreground">{previousLabel}</span>
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1.5 font-medium">Indicador</th>
                <th className="py-1.5 text-right font-medium">Anterior</th>
                <th className="py-1.5 text-right font-medium">Variación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(
                [
                  ["Ingresos", s.serviceIncome + s.otherIncome, previous.serviceIncome + previous.otherIncome, false],
                  ["Gastos", s.operatingExpense, previous.operatingExpense, true],
                  ["Rentabilidad", s.operatingNet, previous.operatingNet, false],
                  ["Vehículos", s.washes, previous.washes, false],
                ] as const
              ).map(([label, current, prev, inverse]) => (
                <tr key={label}>
                  <td className="py-2">{label}</td>
                  <td className="py-2 text-right tabular-nums text-muted-foreground">
                    {label === "Vehículos" ? prev.toLocaleString("es-AR") : money(prev)}
                  </td>
                  <td className="py-2 text-right">
                    <Variation current={current} previous={prev} inverse={inverse} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
