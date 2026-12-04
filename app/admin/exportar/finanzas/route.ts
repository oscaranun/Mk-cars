import ExcelJS from "exceljs"
import type { NextRequest } from "next/server"
import { getAdminClient } from "@/lib/admin/auth"
import { argentinaParts, isValidDate, startOfArgentinaDay, todayArgentina } from "@/lib/admin/format"
import { EXPENSE_CATEGORY, INVESTMENT_EXPENSE_CATEGORIES, PAYMENT_METHOD } from "@/lib/admin/labels"

export const runtime = "nodejs"

type Movement = {
  day: string
  time: string
  type: "Ingreso" | "Gasto"
  source: string
  category: string
  concept: string
  subconcept: string
  classification: string
  client: string
  service: string
  notes: string
  method: string
  amount: number
}

const MONEY_FORMAT = '"$" #,##0.00;[Red]-"$" #,##0.00'
const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B2545" } }
const HEADER_FONT: Partial<ExcelJS.Font> = { bold: true, color: { argb: "FFFFFFFF" } }

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function toDisplayDate(date: string) {
  const [y, m, d] = date.split("-")
  return `${d}/${m}/${y}`
}

/** Strips leading formula characters so spreadsheet apps never evaluate user-entered text. */
function safeText(value: string | null | undefined) {
  if (!value) return ""
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function styleHeader(row: ExcelJS.Row) {
  row.eachCell((c) => {
    c.fill = HEADER_FILL
    c.font = HEADER_FONT
    c.alignment = { vertical: "middle" }
  })
  row.height = 22
}

export async function GET(request: NextRequest) {
  const supabase = await getAdminClient()
  if (!supabase) return new Response("No autorizado", { status: 401 })

  const sp = request.nextUrl.searchParams
  const today = todayArgentina()
  const rawFrom = sp.get("desde") ?? ""
  const rawTo = sp.get("hasta") ?? ""
  let from = isValidDate(rawFrom) ? rawFrom : `${today.slice(0, 7)}-01`
  let to = isValidDate(rawTo) ? rawTo : today
  if (from > to) [from, to] = [to, from]
  const toExclusive = addDays(to, 1)

  const [payments, others, expenses] = await Promise.all([
    supabase
      .from("payments")
      .select("id, amount, method, paid_at, kind, appointment:appointments(service, contact_name, client:clients(full_name))")
      .is("voided_at", null)
      .gte("paid_at", startOfArgentinaDay(from))
      .lt("paid_at", startOfArgentinaDay(toExclusive))
      .limit(20000),
    supabase
      .from("other_incomes")
      .select("id, received_on, concept, subconcept, notes, amount, method, created_at")
      .gte("received_on", from)
      .lt("received_on", toExclusive)
      .limit(20000),
    supabase
      .from("expenses")
      .select("id, spent_on, category, description, subconcept, notes, amount, method, created_at")
      .is("voided_at", null)
      .gte("spent_on", from)
      .lt("spent_on", toExclusive)
      .limit(20000),
  ])
  if (payments.error || others.error || expenses.error) {
    return new Response("Error al exportar", { status: 500 })
  }

  type PaymentRow = {
    amount: number
    method: string | null
    paid_at: string
    kind: string | null
    appointment: { service: string | null; contact_name: string | null; client: { full_name: string } | null } | null
  }

  const method = (m: string | null) => (m ? (PAYMENT_METHOD[m] ?? m) : "")

  const movements: Movement[] = [
    ...((payments.data ?? []) as unknown as PaymentRow[]).map((p) => {
      const parts = argentinaParts(p.paid_at)
      return {
        day: parts.date,
        time: parts.time,
        type: "Ingreso" as const,
        source: "Automático (turno)",
        category: "Cobros de turnos",
        concept: "Cobro de turno",
        subconcept: p.kind === "servicio" ? "Servicio" : "Adicional",
        classification: "Operativo",
        client: p.appointment?.contact_name || p.appointment?.client?.full_name || "",
        service: p.appointment?.service ?? "",
        notes: "",
        method: method(p.method),
        amount: Number(p.amount),
      }
    }),
    ...(others.data ?? []).map((o) => ({
      day: o.received_on,
      time: "",
      type: "Ingreso" as const,
      source: "Manual",
      category: "Otros ingresos",
      concept: o.concept ?? "",
      subconcept: o.subconcept ?? "",
      classification: "Operativo",
      client: "",
      service: "",
      notes: o.notes ?? "",
      method: method(o.method),
      amount: Number(o.amount),
    })),
    ...(expenses.data ?? []).map((e) => {
      const categoryLabel = EXPENSE_CATEGORY[e.category] ?? e.category ?? ""
      return {
        day: e.spent_on,
        time: "",
        type: "Gasto" as const,
        source: "Manual",
        category: categoryLabel,
        concept: e.description || categoryLabel,
        subconcept: e.subconcept ?? "",
        classification: INVESTMENT_EXPENSE_CATEGORIES.has(e.category) ? "Inversión" : "Operativo",
        client: "",
        service: "",
        notes: e.notes ?? "",
        method: method(e.method),
        amount: Number(e.amount),
      }
    }),
  ].sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))

  const income = movements.filter((m) => m.type === "Ingreso").reduce((s, m) => s + m.amount, 0)
  const invested = movements
    .filter((m) => m.type === "Gasto" && m.classification === "Inversión")
    .reduce((s, m) => s + m.amount, 0)
  const operatingSpent = movements
    .filter((m) => m.type === "Gasto" && m.classification === "Operativo")
    .reduce((s, m) => s + m.amount, 0)

  const workbook = new ExcelJS.Workbook()
  workbook.creator = "MK Cars"
  workbook.created = new Date()
  const periodLabel = `${toDisplayDate(from)} al ${toDisplayDate(to)}`

  // Resumen
  const summary = workbook.addWorksheet("Resumen")
  summary.columns = [{ width: 38 }, { width: 22 }, { width: 14 }]
  summary.addRow(["Informe de finanzas"]).font = { bold: true, size: 16 }
  summary.addRow([`Período: ${periodLabel}`]).font = { italic: true }
  summary.addRow([`Generado: ${toDisplayDate(today)}`]).font = { italic: true, color: { argb: "FF666666" } }
  summary.addRow([])
  styleHeader(summary.addRow(["Indicador", "Importe", "Movimientos"]))
  const summaryRows: [string, number, number][] = [
    ["Ingresos totales", income, movements.filter((m) => m.type === "Ingreso").length],
    ["Gastos operativos", operatingSpent, movements.filter((m) => m.type === "Gasto" && m.classification === "Operativo").length],
    ["Resultado operativo", income - operatingSpent, 0],
    ["Inversiones en equipamiento", invested, movements.filter((m) => m.classification === "Inversión").length],
    ["Saldo de caja (resultado − inversiones)", income - operatingSpent - invested, 0],
  ]
  for (const [label, amount, count] of summaryRows) {
    const row = summary.addRow([label, amount, count || ""])
    row.getCell(2).numFmt = MONEY_FORMAT
    if (label.startsWith("Resultado") || label.startsWith("Saldo")) row.font = { bold: true }
  }

  summary.addRow([])
  styleHeader(summary.addRow(["Medio de pago", "Ingresos", "Gastos"]))
  const byMethod = new Map<string, { income: number; spent: number }>()
  for (const m of movements) {
    const key = m.method || "Sin especificar"
    const entry = byMethod.get(key) ?? { income: 0, spent: 0 }
    if (m.type === "Ingreso") entry.income += m.amount
    else entry.spent += m.amount
    byMethod.set(key, entry)
  }
  for (const [key, v] of [...byMethod].sort((a, b) => a[0].localeCompare(b[0]))) {
    const row = summary.addRow([key, v.income, v.spent])
    row.getCell(2).numFmt = MONEY_FORMAT
    row.getCell(3).numFmt = MONEY_FORMAT
  }

  // Movimientos
  const sheet = workbook.addWorksheet("Movimientos", { views: [{ state: "frozen", ySplit: 1 }] })
  sheet.columns = [
    { header: "Fecha", key: "date", width: 12 },
    { header: "Hora", key: "time", width: 8 },
    { header: "Tipo", key: "type", width: 10 },
    { header: "Categoría", key: "category", width: 26 },
    { header: "Concepto", key: "concept", width: 28 },
    { header: "Subconcepto", key: "subconcept", width: 24 },
    { header: "Clasificación", key: "classification", width: 14 },
    { header: "Cliente", key: "client", width: 24 },
    { header: "Servicio", key: "service", width: 22 },
    { header: "Medio de pago", key: "method", width: 16 },
    { header: "Origen", key: "source", width: 18 },
    { header: "Notas", key: "notes", width: 40 },
    { header: "Ingreso", key: "income", width: 15 },
    { header: "Gasto", key: "expense", width: 15 },
    { header: "Importe neto", key: "net", width: 16 },
  ]
  styleHeader(sheet.getRow(1))
  for (const m of movements) {
    const [y, mo, d] = m.day.split("-").map(Number)
    sheet.addRow({
      date: new Date(Date.UTC(y, mo - 1, d)),
      time: m.time,
      type: m.type,
      category: safeText(m.category),
      concept: safeText(m.concept),
      subconcept: safeText(m.subconcept) || "Sin subconcepto",
      classification: m.classification,
      client: safeText(m.client),
      service: safeText(m.service),
      method: m.method,
      source: m.source,
      notes: safeText(m.notes),
      income: m.type === "Ingreso" ? m.amount : null,
      expense: m.type === "Gasto" ? m.amount : null,
      net: m.type === "Ingreso" ? m.amount : -m.amount,
    })
  }
  sheet.getColumn("date").numFmt = "dd/mm/yyyy"
  for (const key of ["income", "expense", "net"]) sheet.getColumn(key).numFmt = MONEY_FORMAT
  if (movements.length > 0) {
    const last = movements.length + 1
    const totals = sheet.addRow({
      notes: "TOTALES",
      income: { formula: `SUM(M2:M${last})`, result: income },
      expense: { formula: `SUM(N2:N${last})`, result: operatingSpent + invested },
      net: { formula: `SUM(O2:O${last})`, result: income - operatingSpent - invested },
    })
    totals.font = { bold: true }
    totals.getCell("notes").alignment = { horizontal: "right" }
  }
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } }

  // Por concepto
  const grouped = workbook.addWorksheet("Por concepto", { views: [{ state: "frozen", ySplit: 1 }] })
  grouped.columns = [
    { header: "Tipo", key: "type", width: 10 },
    { header: "Categoría", key: "category", width: 26 },
    { header: "Concepto", key: "concept", width: 28 },
    { header: "Subconcepto", key: "subconcept", width: 24 },
    { header: "Cantidad", key: "count", width: 10 },
    { header: "Total", key: "total", width: 16 },
    { header: "% del tipo", key: "share", width: 11 },
  ]
  styleHeader(grouped.getRow(1))
  const groups = new Map<string, { type: string; category: string; concept: string; subconcept: string; count: number; total: number }>()
  for (const m of movements) {
    const sub = m.subconcept || "Sin subconcepto"
    const key = [m.type, m.category, m.concept, sub].join("|")
    const g = groups.get(key) ?? { type: m.type, category: m.category, concept: m.concept, subconcept: sub, count: 0, total: 0 }
    g.count += 1
    g.total += m.amount
    groups.set(key, g)
  }
  const typeTotals = { Ingreso: income, Gasto: operatingSpent + invested }
  for (const g of [...groups.values()].sort((a, b) => a.type.localeCompare(b.type) || b.total - a.total)) {
    const base = typeTotals[g.type as keyof typeof typeTotals]
    grouped.addRow({
      type: g.type,
      category: safeText(g.category),
      concept: safeText(g.concept),
      subconcept: safeText(g.subconcept),
      count: g.count,
      total: g.total,
      share: base ? g.total / base : 0,
    })
  }
  grouped.getColumn("total").numFmt = MONEY_FORMAT
  grouped.getColumn("share").numFmt = "0.0%"
  grouped.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: grouped.columnCount } }

  const buffer = await workbook.xlsx.writeBuffer()
  const filename = `finanzas_${from}_al_${to}.xlsx`
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  })
}
