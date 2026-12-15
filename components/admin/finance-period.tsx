import Link from "next/link"
import { TrendingDown, TrendingUp } from "lucide-react"
import { Stat, fieldClass, secondaryButtonClass } from "@/components/admin/ui"
import { money } from "@/lib/admin/format"
import { percentChange, type Period, type PeriodMode, type PeriodSummary } from "@/lib/cashflow/period"

const MODES: { mode: PeriodMode; label: string }[] = [
  { mode: "mes", label: "Mes en curso" },
  { mode: "inicio", label: "Desde el inicio" },
  { mode: "personalizado", label: "Personalizado" },
]

const DESCRIPTIONS: Record<PeriodMode, string> = {
  mes: "Del 1° del mes a hoy",
  inicio: "Desde el inicio de la actividad a hoy",
  personalizado: "Rango elegido",
}

export function periodQuery(period: Period): Record<string, string> {
  if (period.mode === "personalizado") return { modo: "personalizado", desde: period.from, hasta: period.to }
  return { modo: period.mode }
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
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Modalidad del período" className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-1">
        {MODES.map(({ mode, label }) => {
          const active = mode === period.mode
          const target: Record<string, string> =
            mode === "personalizado" ? { modo: "personalizado", desde: period.from, hasta: period.to } : { modo: mode }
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
      ) : null}

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">{DESCRIPTIONS[period.mode]}</span>
          <span className="text-sm font-medium">{period.label}</span>
        </div>
        <p className="flex shrink-0 flex-col items-end">
          <span className="text-2xl font-semibold tabular-nums leading-none text-electric">
            {period.days.toLocaleString("es-AR")}
          </span>
          <span className="text-xs text-muted-foreground">
            {period.days === 1 ? "día transcurrido" : "días transcurridos"}
          </span>
        </p>
      </div>
      {period.to > today && (
        <p className="text-xs text-muted-foreground">
          El período termina después de hoy: los días se cuentan hasta hoy.
        </p>
      )}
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
