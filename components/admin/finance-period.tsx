import Link from "next/link"
import { TrendingDown, TrendingUp } from "lucide-react"
import { Stat, fieldClass, secondaryButtonClass } from "@/components/admin/ui"
import { money } from "@/lib/admin/format"
import { percentChange, shortDate, type Period, type PeriodMode, type PeriodSummary } from "@/lib/cashflow/period"

const MODES: { mode: PeriodMode; label: string }[] = [
  { mode: "mes", label: "Mes calendario" },
  { mode: "operativo", label: "Mes operativo" },
  { mode: "inicio", label: "Desde el inicio" },
  { mode: "personalizado", label: "Personalizado" },
]

const DESCRIPTIONS: Record<PeriodMode, string> = {
  mes: "Del 1° al último día del mes (hasta hoy si está en curso)",
  operativo: "Mes contado desde el inicio de actividades",
  inicio: "Acumulado desde el inicio de actividades a hoy",
  personalizado: "Rango elegido",
}

export type PeriodOptions = { calendar: { value: string; label: string }[]; operating: { value: string; label: string }[] }

export function periodQuery(period: Period): Record<string, string> {
  if (period.mode === "personalizado") return { modo: "personalizado", desde: period.from, hasta: period.to }
  if (period.mode === "mes") return { modo: "mes", mes: period.ref }
  if (period.mode === "operativo") return { modo: "operativo", n: period.ref }
  return { modo: period.mode }
}

function href(base: Record<string, string | undefined>, extra: Record<string, string>) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries({ ...base, ...extra })) if (v) params.set(k, v)
  return `?${params.toString()}`
}

export const percent = (value: number | null) =>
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

function HiddenKeep({ keep }: { keep: Record<string, string | undefined> }) {
  return <>{Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}</>
}

export function FinancePeriodSelector({
  period,
  today,
  keep,
  start,
  options,
}: {
  period: Period
  today: string
  keep: Record<string, string | undefined>
  start: string
  options: PeriodOptions
}) {
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Modalidad del período" className="grid grid-cols-2 gap-1 rounded-2xl border border-border bg-surface p-1 sm:grid-cols-4">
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

      {(period.mode === "mes" || period.mode === "operativo") && (
        <form method="get" className="grid grid-cols-[1fr_auto] gap-2">
          <input type="hidden" name="modo" value={period.mode} />
          <HiddenKeep keep={keep} />
          <label htmlFor="periodo-ref" className="sr-only">
            {period.mode === "mes" ? "Mes calendario" : "Mes operativo"}
          </label>
          <select
            id="periodo-ref"
            name={period.mode === "mes" ? "mes" : "n"}
            defaultValue={period.ref}
            className={fieldClass}
          >
            {(period.mode === "mes" ? options.calendar : options.operating).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button type="submit" className={`${secondaryButtonClass} min-h-11`}>
            Ver
          </button>
        </form>
      )}

      {period.mode === "personalizado" ? (
        <form method="get" className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input type="hidden" name="modo" value="personalizado" />
          <HiddenKeep keep={keep} />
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
          <span className="text-xs text-muted-foreground">Inicio de actividades: {shortDate(start)}</span>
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
        <p className="text-xs text-muted-foreground">El período termina después de hoy: los días se cuentan hasta hoy.</p>
      )}
    </div>
  )
}

function Group({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  )
}

function Row({ label, value, strong = false, hint }: { label: string; value: string; strong?: boolean; hint?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-lg font-semibold" : "font-semibold"}`}>{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  )
}

const signedMoney = (v: number) => (v > 0 ? `+${money(v)}` : money(v))

export function FinancePeriodSummary({
  summary,
  previous,
  previousLabel,
  payable,
  payableCount,
}: {
  summary: PeriodSummary
  previous: PeriodSummary | null
  previousLabel: string
  payable: number
  payableCount: number
}) {
  const s = summary
  const c = s.counts
  const r = s.recovery
  return (
    <div className="flex flex-col gap-4">
      <Group id="fp-result" title="Resultado económico del período">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            label="Ingresos operativos cobrados"
            value={money(s.operatingIncome)}
            hint={`Servicios ${money(s.serviceIncome)} + adicionales ${money(s.extrasIncome)}${s.otherIncome ? ` + otros ${money(s.otherIncome)}` : ""}`}
          />
          <Stat label="Gastos operativos recurrentes" value={money(s.operatingExpense)} hint="Personal, fijos y variables" />
          <Stat label="Resultado operativo recurrente" value={money(s.operatingNet)} hint={`Margen ${percent(s.margin)}`} />
          <Stat
            label="Resultado después de extraordinarios"
            value={money(s.afterExtraordinary)}
            hint={s.extraordinary ? `Extraordinarios ${money(s.extraordinary)}` : "Sin gastos extraordinarios"}
          />
        </dl>
      </Group>

      <Group id="fp-ops" title="Operación">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Vehículos lavados" value={c.vehicles.toLocaleString("es-AR")} hint="Por fecha de realización" />
          <Stat
            label="Servicios realizados"
            value={c.services.toLocaleString("es-AR")}
            hint={`${c.paidServices} cobrados · ${c.pendingServices} pendientes`}
          />
          <Stat
            label="Ticket promedio por vehículo"
            value={c.ticketPerVehicle === null ? "—" : money(c.ticketPerVehicle)}
            hint={`Facturado ${money(c.billed)} ÷ ${c.vehicles} vehículos`}
          />
          <Stat
            label="Adicionales cobrados"
            value={money(c.extrasAmount)}
            hint={`${c.extras} adicional${c.extras === 1 ? "" : "es"} · fuera del ticket`}
          />
        </dl>
      </Group>

      <Group id="fp-exp" title="Gastos por categoría">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Comisiones y remuneraciones" value={money(s.staff)} />
          <Stat label="Gastos fijos recurrentes" value={money(s.fixed)} />
          <Stat label="Gastos variables" value={money(s.variable)} hint="Insumos, combustible y otros" />
          <Stat label="Gastos extraordinarios" value={money(s.extraordinary)} hint="No recurrentes, fuera de la proyección" />
        </dl>
      </Group>

      <Group id="fp-flow" title="Flujo de fondos del período">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border p-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
          <Row label="Flujo operativo" value={signedMoney(s.operatingFlow)} />
          <Row label="Flujo de inversiones" value={signedMoney(s.investingFlow)} />
          <Row label="Aportes y retiros de socios" value={signedMoney(s.partnerFlow)} hint={`+${money(s.contributions)} / −${money(s.withdrawals)}`} />
          <Row label="Flujo neto del período" value={signedMoney(s.netFlow)} strong />
          <Row label="Flujo neto acumulado" value={signedMoney(s.cumulativeNet)} hint="Desde el inicio al cierre" />
        </dl>
      </Group>

      <dl className="flex flex-col gap-1 rounded-3xl border border-electric bg-card p-4 shadow-soft">
        <dt className="text-xs font-medium text-electric">Saldo real disponible en cuentas y efectivo</dt>
        <dd className="text-3xl font-semibold tabular-nums tracking-tight">{money(s.closingCash)}</dd>
        <dd className="text-xs leading-relaxed text-muted-foreground">
          Saldo al inicio del período {money(s.openingCash)} {s.netFlow >= 0 ? "+" : "−"} flujo neto {money(Math.abs(s.netFlow))}.
          No es el capital pendiente de recuperar.
        </dd>
        <dd className="mt-2 grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-3">
          <Row label="Lemon" value={money(s.cashByMethod.lemon)} strong />
          <Row label="Galicia (transferencia)" value={money(s.cashByMethod.transfer)} strong />
          <Row label="Efectivo" value={money(s.cashByMethod.cash)} strong />
          {s.cashByMethod.other !== 0 && (
            <div className="col-span-2">
              <Row label="Sin medio de pago (saldo inicial, aportes en especie o ajustes)" value={money(s.cashByMethod.other)} />
            </div>
          )}
        </dd>
      </dl>

      <section aria-labelledby="fp-inv" className="flex flex-col gap-3 rounded-2xl border border-border p-4">
        <h3 id="fp-inv" className="text-sm font-semibold">
          Inversión y recupero del capital (al cierre del período)
        </h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
          <Row label="Inversión inicial" value={money(r.initialInvestment)} />
          <Row label="Inversiones adicionales" value={money(r.additionalInvestment)} />
          <Row label="Capital total invertido" value={money(r.capitalTotal)} strong />
          <Row label="Resultado operativo acumulado" value={money(r.operatingResultToDate)} hint="Después de extraordinarios" />
          <Row label="Recupero teórico" value={percent(r.theoreticalShare)} hint="Resultado acumulado ÷ capital" />
          <Row label="Recupero efectivo" value={percent(r.effectiveShare)} hint={`Distribuido a socios ${money(r.distributions)}`} />
          <Row label="Capital pendiente de recuperar" value={money(r.pendingCapital)} strong />
          <Row label="Invertido en el período" value={money(s.initialInvestment + s.additionalInvestment)} />
        </dl>
      </section>

      <Group id="fp-pending" title="Pendientes (no incluidos en el flujo)">
        <dl className="grid grid-cols-2 gap-3">
          <Stat
            label="Pendiente de cobro"
            value={money(s.receivableToDate)}
            hint={`Servicios realizados hasta el cierre sin cobrar · ${c.pendingServices} del período`}
          />
          <Stat
            label="Pendiente de pago"
            value={money(payable)}
            hint={`${payableCount} gasto${payableCount === 1 ? "" : "s"} con fecha de pago futura`}
          />
        </dl>
      </Group>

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
                  ["Ingresos operativos", s.operatingIncome, previous.operatingIncome, false, true],
                  ["Gastos recurrentes", s.operatingExpense, previous.operatingExpense, true, true],
                  ["Resultado recurrente", s.operatingNet, previous.operatingNet, false, true],
                  ["Vehículos", c.vehicles, previous.counts.vehicles, false, false],
                ] as const
              ).map(([label, current, prev, inverse, isMoney]) => (
                <tr key={label}>
                  <td className="py-2">{label}</td>
                  <td className="py-2 text-right tabular-nums text-muted-foreground">
                    {isMoney ? money(prev) : prev.toLocaleString("es-AR")}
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
