"use client"

import { useState } from "react"
import { fieldClass, secondaryButtonClass } from "@/components/admin/ui"
import { addMonth } from "@/lib/cashflow/model"

const whole = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })
const money = (v: number) => whole.format(v)
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`)
const SCENARIOS = [4, 5, 6, 7, 8]

export type SimulatorBase = {
  /** Vehicles per worked day observed since the start of activity. */
  vehiclesPerDay: number
  daysPerMonth: number
  ticket: number
  commissionRate: number
  fixedMonthly: number
  variablePerVehicle: number
  provisionMonthly: number
  capitalTotal: number
  pendingCapital: number
  today: string
}

type Inputs = Omit<SimulatorBase, "capitalTotal" | "pendingCapital" | "today" | "vehiclesPerDay"> & { custom: number }

export function scenario(v: number, i: Inputs, capitalTotal: number, pendingCapital: number, today: string) {
  const vehicles = v * i.daysPerMonth
  const revenue = vehicles * i.ticket
  const commissions = revenue * i.commissionRate
  const variable = vehicles * i.variablePerVehicle
  const expenses = commissions + variable + i.fixedMonthly + i.provisionMonthly
  const profit = revenue - expenses
  const months = pendingCapital <= 0 ? 0 : profit > 0 ? pendingCapital / profit : null
  return {
    vehicles,
    revenue,
    expenses,
    profit,
    margin: revenue > 0 ? profit / revenue : null,
    flow24: profit * 24,
    roiMonthly: capitalTotal > 0 ? profit / capitalTotal : null,
    roiAnnual: capitalTotal > 0 ? (profit * 12) / capitalTotal : null,
    months,
    date: months === null ? null : months === 0 ? today.slice(0, 7) : addMonth(today.slice(0, 7), Math.ceil(months)),
  }
}

const monthLabel = (month: string) =>
  new Date(`${month}-15T12:00:00-03:00`).toLocaleDateString("es-AR", { month: "short", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" })

function Field({ label, value, onChange, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; step?: number; suffix?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <span className="flex items-center gap-1">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className={`${fieldClass} tabular-nums`}
        />
        {suffix && <span className="shrink-0">{suffix}</span>}
      </span>
    </label>
  )
}

export function ProfitabilitySimulator({ base }: { base: SimulatorBase }) {
  const initial: Inputs = {
    custom: Math.round(base.vehiclesPerDay * 10) / 10,
    daysPerMonth: base.daysPerMonth,
    ticket: Math.round(base.ticket),
    commissionRate: base.commissionRate,
    fixedMonthly: Math.round(base.fixedMonthly),
    variablePerVehicle: Math.round(base.variablePerVehicle),
    provisionMonthly: Math.round(base.provisionMonthly),
  }
  const [inputs, setInputs] = useState(initial)
  const set = <K extends keyof Inputs>(key: K) => (value: Inputs[K]) => setInputs((c) => ({ ...c, [key]: value }))
  const rows = [...SCENARIOS, inputs.custom]
    .filter((v, idx, all) => v > 0 && all.indexOf(v) === idx)
    .sort((a, b) => a - b)
    .map((v) => ({ v, actual: v === inputs.custom, ...scenario(v, inputs, base.capitalTotal, base.pendingCapital, base.today) }))

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-3xl border border-border bg-card p-4" aria-labelledby="sim-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="sim-title" className="font-semibold">
            Simulador de rentabilidad
          </h2>
          <p className="text-pretty text-xs leading-relaxed text-muted-foreground">
            Valores iniciales tomados de los resultados reales desde el inicio, sin gastos extraordinarios. Es una
            simulación: no modifica el flujo ni los movimientos.
          </p>
        </div>
        <button type="button" className={secondaryButtonClass} onClick={() => setInputs(initial)}>
          Volver a los valores reales
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="Vehículos por día (escenario propio)" value={inputs.custom} step={0.5} onChange={set("custom")} />
        <Field label="Días trabajados por mes" value={inputs.daysPerMonth} onChange={(v) => set("daysPerMonth")(Math.min(31, v))} />
        <Field label="Ticket promedio por vehículo" value={inputs.ticket} step={500} onChange={set("ticket")} />
        <Field
          label="Comisiones del personal"
          value={Math.round(inputs.commissionRate * 1000) / 10}
          step={0.5}
          suffix="%"
          onChange={(v) => set("commissionRate")(Math.min(100, v) / 100)}
        />
        <Field label="Gastos fijos mensuales" value={inputs.fixedMonthly} step={10000} onChange={set("fixedMonthly")} />
        <Field label="Gastos variables por vehículo" value={inputs.variablePerVehicle} step={100} onChange={set("variablePerVehicle")} />
        <Field label="Previsión mantenimiento y amortización" value={inputs.provisionMonthly} step={10000} onChange={set("provisionMonthly")} />
        <div className="flex flex-col justify-end gap-1 text-xs text-muted-foreground">
          <span>Capital total invertido</span>
          <span className="text-sm font-medium tabular-nums text-foreground">{money(base.capitalTotal)}</span>
          <span>Pendiente de recuperar {money(base.pendingCapital)}</span>
        </div>
      </div>

      <div className="min-w-0 overflow-x-auto rounded-2xl border border-border/70">
        <table className="w-full text-sm">
          <caption className="sr-only">Escenarios de rentabilidad mensual según vehículos por día</caption>
          <thead>
            <tr className="text-xs text-muted-foreground">
              {[
                "Vehículos/día",
                "Facturación mensual",
                "Gastos mensuales",
                "Ganancia operativa",
                "Margen",
                "Flujo proyectado 24 meses",
                "Rentab. mensual",
                "Rentab. anual",
                "Meses de recupero",
                "Fecha de recupero",
              ].map((h, i) => (
                <th key={h} scope="col" className={`border-b border-border/60 px-3 py-2 font-medium ${i ? "text-right" : "text-left"}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.v} className={r.actual ? "bg-primary/10" : ""}>
                <th scope="row" className="border-b border-border/60 px-3 py-2 text-left font-medium tabular-nums">
                  {r.v.toLocaleString("es-AR")}
                  {r.actual && <span className="ml-2 text-xs font-normal text-electric">propio</span>}
                </th>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">{money(r.revenue)}</td>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">{money(r.expenses)}</td>
                <td className={`border-b border-border/60 px-3 py-2 text-right font-medium tabular-nums ${r.profit < 0 ? "text-red-200" : "text-emerald-300"}`}>
                  {money(r.profit)}
                </td>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">{pct(r.margin)}</td>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">{money(r.flow24)}</td>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">{pct(r.roiMonthly)}</td>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">{pct(r.roiAnnual)}</td>
                <td className="border-b border-border/60 px-3 py-2 text-right tabular-nums">
                  {r.months === null ? "Sin ganancia" : r.months === 0 ? "Recuperado" : r.months.toLocaleString("es-AR", { maximumFractionDigits: 1 })}
                </td>
                <td className="border-b border-border/60 px-3 py-2 text-right capitalize tabular-nums">{r.date ? monthLabel(r.date) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Gastos mensuales = comisiones (% de la facturación) + variables por vehículo + fijos + previsión. La
        rentabilidad se mide sobre el capital total invertido; el recupero, sobre el capital pendiente.
      </p>
    </section>
  )
}
