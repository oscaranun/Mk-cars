import { addMonth, argentinaDate, roundCash } from "./model"
import type { Movement, RealFlow } from "./real"
import type { Dataset } from "./types"

/** Movements before this date count as initial investment (pre-opening setup). */
export const OPERATIONS_START = "2026-11-05"
/** First day of activity, used as the start of the "Desde el inicio" view. */
export const ACTIVITY_START = "2026-11-04"

export type PeriodMode = "mes" | "inicio" | "personalizado"
/** `days` counts the calendar days elapsed in the period, both ends included and capped at today. */
export type Period = { mode: PeriodMode; key: string; from: string; to: string; label: string; days: number }

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const shortDate = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`
const validDate = (value: string | undefined): value is string =>
  !!value && DATE_RE.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value
const lastDay = (month: string) => {
  const [y, m] = month.split("-").map(Number)
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`
}
const shiftDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const dayCount = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1

function makePeriod(mode: PeriodMode, from: string, to: string, today: string): Period {
  const end = to < today ? to : today
  return {
    mode,
    key: `${from}_${to}`,
    from,
    to,
    label: `${shortDate(from)} – ${shortDate(to)}`,
    days: from > end ? 0 : dayCount(from, end),
  }
}

export function currentMonthPeriod(today: string): Period {
  return makePeriod("mes", `${today.slice(0, 7)}-01`, today, today)
}

export function sinceStartPeriod(today: string): Period {
  return makePeriod("inicio", ACTIVITY_START, today < ACTIVITY_START ? ACTIVITY_START : today, today)
}

export function resolvePeriod(params: { modo?: string; desde?: string; hasta?: string }, today: string): Period {
  if (params.modo === "personalizado") {
    let from = validDate(params.desde) ? params.desde : ACTIVITY_START
    let to = validDate(params.hasta) ? params.hasta : today
    if (from > to) [from, to] = [to, from]
    return makePeriod("personalizado", from, to, today)
  }
  if (params.modo === "inicio") return sinceStartPeriod(today)
  return currentMonthPeriod(today)
}

/**
 * The comparable preceding period: same days of the previous month for "mes", the same length right before
 * for "personalizado". "Desde el inicio" has nothing before it to compare against.
 */
export function previousPeriod(period: Period): Period | null {
  if (period.mode === "inicio") return null
  if (period.mode === "mes") {
    const month = addMonth(period.from.slice(0, 7), -1)
    const end = lastDay(month)
    const sameDay = `${month}-${period.to.slice(8, 10)}`
    const to = sameDay < end ? sameDay : end
    return makePeriod("mes", `${month}-01`, to, to)
  }
  const to = shiftDays(period.from, -1)
  const from = shiftDays(to, -(dayCount(period.from, period.to) - 1))
  return makePeriod("personalizado", from, to, to)
}

export type PeriodSummary = {
  income: number
  serviceIncome: number
  otherIncome: number
  capital: number
  expense: number
  commissions: number
  fixed: number
  variable: number
  operatingExpense: number
  operatingNet: number
  margin: number | null
  initialInvestment: number
  newInvestment: number
  withdrawals: number
  net: number
  washes: number
  ticket: number | null
  openingCash: number
  closingCash: number
  initialInvestedToDate: number
  accountCash: number
  /** accountCash split by payment method; `other` holds the opening balance and rows without a method. */
  accountByMethod: { lemon: number; transfer: number; cash: number; other: number }
  investedToDate: number
  recoveredToDate: number
  roi: number | null
  movements: number
}

const VARIABLE = new Set(["materials", "fees", "operating"])
const isInitialInvestment = (m: Movement) => m.origin === "inversion" || m.date < OPERATIONS_START

/**
 * Uses the same classified movements as Flujo de fondos, filtered by the real payment/collection date,
 * so each cobro or gasto lands in exactly one period.
 */
export function summarizePeriod(flow: RealFlow, data: Dataset, period: Period, openingBalance: number): PeriodSummary {
  const active = flow.movements.filter((m) => !m.excluded && m.date <= flow.today)
  const inRange = active.filter((m) => m.date >= period.from && m.date <= period.to)
  const total = (rows: Movement[], test: (m: Movement) => boolean) =>
    roundCash(rows.filter(test).reduce((s, m) => s + m.amount, 0))

  const serviceIncome = total(inRange, (m) => m.section === "sales")
  const otherIncome = total(inRange, (m) => m.section === "other_income")
  const capital = total(inRange, (m) => m.section === "capital")
  const commissions = total(inRange, (m) => m.section === "worker")
  const fixed = total(inRange, (m) => m.section === "fixed")
  const variable = total(inRange, (m) => VARIABLE.has(m.section))
  const initialInvestment = total(inRange, (m) => m.section === "investment" && isInitialInvestment(m))
  const newInvestment = total(inRange, (m) => m.section === "investment" && !isInitialInvestment(m))
  const withdrawals = total(inRange, (m) => m.section === "withdrawal")
  const income = roundCash(serviceIncome + otherIncome + capital)
  const operatingExpense = roundCash(commissions + fixed + variable)
  const expense = roundCash(operatingExpense + initialInvestment + newInvestment + withdrawals)
  const operatingIncome = roundCash(serviceIncome + otherIncome)
  const operatingNet = roundCash(operatingIncome - operatingExpense)
  const net = roundCash(income - expense)

  const signed = (m: Movement) => (m.direction === "income" ? m.amount : -m.amount)
  const openingCash = roundCash(
    openingBalance + active.filter((m) => m.date < period.from).reduce((s, m) => s + signed(m), 0),
  )

  const toDate = active.filter((m) => m.date <= period.to)
  const investedToDate = total(toDate, (m) => m.section === "investment")
  const initialInvestedToDate = total(toDate, (m) => m.section === "investment" && isInitialInvestment(m))
  const closingCash = roundCash(openingCash + net)
  // Initial investment is added back in accountCash, so leaving it out keeps both splits consistent.
  const byMethod = { lemon: 0, transfer: 0, cash: 0, other: openingBalance }
  for (const m of toDate) {
    if (m.section === "investment" && isInitialInvestment(m)) continue
    const key =
      m.method === "lemon" ? "lemon" : m.method === "transferencia" ? "transfer" : m.method === "efectivo" ? "cash" : "other"
    byMethod[key] += signed(m)
  }
  const accountByMethod = {
    lemon: roundCash(byMethod.lemon),
    transfer: roundCash(byMethod.transfer),
    cash: roundCash(byMethod.cash),
    other: roundCash(byMethod.other),
  }
  const recoveredToDate = roundCash(
    toDate.reduce(
      (s, m) =>
        m.section === "sales" || m.section === "other_income"
          ? s + m.amount
          : m.section === "worker" || m.section === "fixed" || VARIABLE.has(m.section)
            ? s - m.amount
            : s,
      0,
    ),
  )

  const demo = new Set(data.demoClientIds)
  const washes = data.services.filter((s) => {
    if (s.client_id && demo.has(s.client_id)) return false
    const day = argentinaDate(s.performed_at)
    return day >= period.from && day <= period.to && day <= flow.today
  }).length

  return {
    income,
    serviceIncome,
    otherIncome,
    capital,
    expense,
    commissions,
    fixed,
    variable,
    operatingExpense,
    operatingNet,
    margin: operatingIncome > 0 ? operatingNet / operatingIncome : null,
    initialInvestment,
    newInvestment,
    withdrawals,
    net,
    washes,
    ticket: washes > 0 ? roundCash(serviceIncome / washes) : null,
    openingCash,
    closingCash,
    initialInvestedToDate,
    accountCash: roundCash(closingCash + initialInvestedToDate),
    accountByMethod,
    investedToDate,
    recoveredToDate,
    roi: investedToDate > 0 ? recoveredToDate / investedToDate : null,
    movements: inRange.length,
  }
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null
  return (current - previous) / Math.abs(previous)
}
