/** Shared types and date maths for Sales & profit. Mirrors backend/src/routes/reports.ts. */

export type Group = 'day' | 'week' | 'month' | 'year'
export const EXPENSE_CATEGORIES = ['ads', 'production', 'packaging', 'delivery', 'salaries', 'rent', 'software', 'photography', 'other'] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  ads: 'Ads and promotion',
  production: 'Samples and production',
  packaging: 'Packaging',
  delivery: 'Delivery and logistics',
  salaries: 'Salaries',
  rent: 'Rent',
  software: 'Software and tools',
  photography: 'Photography and video',
  other: 'Other',
}

export interface Expense {
  _id: string
  date: string // ISO
  category: ExpenseCategory
  amount: number
  note?: string
}

export interface PnlRow {
  orders: number
  units: number
  sales: number
  deliveryIn: number
  cogs: number
  fees: number
  deliveryOut: number
  expenses: number
  revenue: number
  grossProfit: number
  netProfit: number
  aov: number
}

export interface Report {
  range: { from: string; to: string; group: Group }
  previousRange: { from: string; to: string }
  series: (PnlRow & { date: string })[]
  totals: PnlRow
  previous: PnlRow
  missingCostLines: number
  expensesByCategory: { category: ExpenseCategory; amount: number }[]
  topProducts: { name: string; units: number; sales: number; cogs: number; profit: number }[]
}

/** What support staff get from /reports: the sales side only, no costs or profit. */
export type SalesRow = Pick<PnlRow, 'orders' | 'units' | 'sales' | 'deliveryIn' | 'revenue' | 'aov'>
export interface SalesReport {
  scope: 'sales'
  range: Report['range']
  previousRange: Report['previousRange']
  series: (SalesRow & { date: string })[]
  totals: SalesRow
  previous: SalesRow
  topProducts: { name: string; units: number; sales: number }[]
}
const pickSales = ({ orders, units, sales, deliveryIn, revenue, aov }: PnlRow): SalesRow => ({ orders, units, sales, deliveryIn, revenue, aov })
/** Same trimming the backend does, for demo mode. */
export const toSalesReport = (r: Report): SalesReport => ({
  scope: 'sales',
  range: r.range,
  previousRange: r.previousRange,
  series: r.series.map((s) => ({ date: s.date, ...pickSales(s) })),
  totals: pickSales(r.totals),
  previous: pickSales(r.previous),
  topProducts: [...r.topProducts].sort((a, b) => b.sales - a.sales).map(({ name, units, sales }) => ({ name, units, sales })),
})

/* ── Calendar days as YYYY-MM-DD in Lagos time ── */
export const lagosDay = (d: Date | string) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
const parseDay = (s: string) => new Date(`${s}T00:00:00Z`)
const ymd = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (s: string, n: number) => ymd(new Date(parseDay(s).getTime() + n * 86400_000))
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400_000)

export function bucketStart(s: string, g: Group) {
  const d = parseDay(s)
  if (g === 'week') return addDays(s, -((d.getUTCDay() + 6) % 7))
  if (g === 'month') return `${s.slice(0, 7)}-01`
  if (g === 'year') return `${s.slice(0, 4)}-01-01`
  return s
}
export function nextBucket(s: string, g: Group) {
  const d = parseDay(s)
  if (g === 'week') return addDays(s, 7)
  if (g === 'month') return ymd(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))
  if (g === 'year') return `${d.getUTCFullYear() + 1}-01-01`
  return addDays(s, 1)
}

/* ── Range presets ── */
export type Preset = 'today' | 'week' | 'month' | 'last30' | 'year' | 'last12' | 'custom'
export const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'last30', label: 'Last 30 days' },
  { id: 'year', label: 'This year' },
  { id: 'last12', label: 'Last 12 months' },
  { id: 'custom', label: 'Custom' },
]

export function presetRange(p: Exclude<Preset, 'custom'>, today = lagosDay(new Date())): { from: string; to: string; group: Group } {
  switch (p) {
    case 'today':
      return { from: today, to: today, group: 'day' }
    case 'week':
      return { from: bucketStart(today, 'week'), to: today, group: 'day' }
    case 'month':
      return { from: bucketStart(today, 'month'), to: today, group: 'day' }
    case 'last30':
      return { from: addDays(today, -29), to: today, group: 'day' }
    case 'year':
      return { from: bucketStart(today, 'year'), to: today, group: 'month' }
    case 'last12':
      return { from: addDays(today, -364), to: today, group: 'month' }
  }
}

/** A sensible grouping for any span, and which groupings make sense at all. */
export function autoGroup(from: string, to: string): Group {
  const span = daysBetween(from, to) + 1
  return span <= 45 ? 'day' : span <= 140 ? 'week' : span <= 1100 ? 'month' : 'year'
}
export function groupAllowed(g: Group, from: string, to: string) {
  const span = daysBetween(from, to) + 1
  if (g === 'day') return span <= 400
  if (g === 'week') return span >= 7 && span <= 1100
  if (g === 'month') return span >= 28
  return span >= 365
}

/* ── Labels ── */
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => parseDay(s).toLocaleDateString('en-NG', { ...o, timeZone: 'UTC' })
export function bucketLabel(s: string, g: Group, long = false) {
  if (g === 'year') return s.slice(0, 4)
  if (g === 'month') return fmt(s, long ? { month: 'long', year: 'numeric' } : { month: 'short' })
  if (g === 'week') return long ? `Week of ${fmt(s, { day: 'numeric', month: 'short', year: 'numeric' })}` : fmt(s, { day: 'numeric', month: 'short' })
  return fmt(s, long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })
}
export function rangeLabel(from: string, to: string) {
  if (from === to) return fmt(from, { day: 'numeric', month: 'short', year: 'numeric' })
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  return `${fmt(from, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })} to ${fmt(to, { day: 'numeric', month: 'short', year: 'numeric' })}`
}

/* ── Profit maths (same formula as the API) ── */
export function withProfit<T extends Omit<PnlRow, 'revenue' | 'grossProfit' | 'netProfit' | 'aov'>>(r: T): T & PnlRow {
  const revenue = r.sales + r.deliveryIn
  const grossProfit = revenue - r.cogs - r.fees - r.deliveryOut
  return { ...r, revenue, grossProfit, netProfit: grossProfit - r.expenses, aov: r.orders ? Math.round(revenue / r.orders) : 0 }
}

/** Paystack: 1.5% + ₦100 local (₦100 waived under ₦2,500, capped at ₦2,000); 3.9% + ₦100 international. */
export function paystackFee(amount: number, international: boolean) {
  if (international) return Math.round(amount * 0.039 + 100)
  return Math.round(Math.min(amount * 0.015 + (amount < 2500 ? 0 : 100), 2000))
}
