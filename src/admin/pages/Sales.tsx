import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Download, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStaffAuth } from '../../lib/stores'
import { adminApi } from '../api'
import {
  autoGroup,
  bucketLabel,
  CATEGORY_LABEL,
  daysBetween,
  EXPENSE_CATEGORIES,
  groupAllowed,
  lagosDay,
  PRESETS,
  presetRange,
  rangeLabel,
  type Expense,
  type ExpenseCategory,
  type Group,
  type PnlRow,
  type Preset,
  type Report,
  type SalesReport,
} from '../finance'
import { Button, Card, Drawer, Empty, Field, inputCls, money, PageHead } from '../ui'

/* Chart colours, validated for colour-blind separation and 3:1 contrast on the card surface. */
const C = { revenue: '#c47f37', costs: '#a8452c', profit: '#08779a', orders: '#3b2a20' }
const GRID = 'rgba(31,22,17,0.08)'
const AXIS = 'rgba(31,22,17,0.55)'

const short = (n: number) => {
  const a = Math.abs(n)
  const s = a >= 1_000_000 ? `₦${(a / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}m` : a >= 1000 ? `₦${Math.round(a / 1000)}k` : `₦${a}`
  return n < 0 ? `−${s}` : s
}
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '—')
const signed = (n: number) => (n < 0 ? `−${money(-n)}` : money(n))
/** Tiles have room for about ten characters; switch to ₦63.57m above ₦10m. */
const compact = (n: number) => (Math.abs(n) >= 10_000_000 ? `${n < 0 ? '−' : ''}₦${(Math.abs(n) / 1_000_000).toFixed(2)}m` : signed(n))

/* ── Range state lives in the URL so a view can be bookmarked or shared ── */
function useRange() {
  const [params, setParams] = useSearchParams()
  const preset = (params.get('range') as Preset) ?? 'month'
  const base = preset === 'custom' ? null : presetRange(preset)
  const today = lagosDay(new Date())
  const from = base?.from ?? params.get('from') ?? today
  const to = base?.to ?? params.get('to') ?? today
  const wanted = (params.get('group') as Group) ?? base?.group ?? autoGroup(from, to)
  const group = groupAllowed(wanted, from, to) ? wanted : autoGroup(from, to)
  const set = (next: Record<string, string | null>) =>
    setParams(
      (p) => {
        Object.entries(next).forEach(([k, v]) => (v === null ? p.delete(k) : p.set(k, v)))
        return p
      },
      { replace: true },
    )
  return { preset, from, to, group, set, today }
}

function Controls({ r }: { r: ReturnType<typeof useRange> }) {
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-ink/60">Period</p>
        <div className="flex flex-wrap gap-1 rounded-full bg-ink/[0.05] p-1" role="group" aria-label="Period">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              aria-pressed={r.preset === p.id}
              onClick={() => r.set(p.id === 'custom' ? { range: 'custom', from: r.from, to: r.to, group: null } : { range: p.id, from: null, to: null, group: null })}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${r.preset === p.id ? 'bg-espresso text-cream shadow-sm' : 'text-ink/70 hover:text-ink'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {r.preset === 'custom' && (
        <div className="flex items-end gap-2">
          <Field label="From" htmlFor="rf">
            <input id="rf" type="date" value={r.from} max={r.to} onChange={(e) => e.target.value && r.set({ from: e.target.value, group: null })} className={`${inputCls} py-1.5`} />
          </Field>
          <Field label="To" htmlFor="rt">
            <input id="rt" type="date" value={r.to} min={r.from} max={r.today} onChange={(e) => e.target.value && r.set({ to: e.target.value, group: null })} className={`${inputCls} py-1.5`} />
          </Field>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-ink/60">Show by</p>
        <div className="flex gap-1 rounded-full bg-ink/[0.05] p-1" role="group" aria-label="Show by">
          {(['day', 'week', 'month', 'year'] as const).map((g) => {
            const ok = groupAllowed(g, r.from, r.to)
            return (
              <button
                key={g}
                disabled={!ok}
                aria-pressed={r.group === g}
                onClick={() => r.set({ group: g })}
                title={ok ? undefined : 'Not available for this period'}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${r.group === g ? 'bg-cream text-ink shadow-sm ring-1 ring-ink/10' : 'text-ink/70 hover:text-ink'}`}
              >
                {g[0].toUpperCase() + g.slice(1)}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ── Change vs the previous period: arrow + words, never colour alone ── */
function Delta({ now, before, dark = false }: { now: number; before: number; dark?: boolean }) {
  if (!before && !now) return <span className={dark ? 'text-cream/50' : 'text-ink/45'}>No change</span>
  if (!before) return <span className={dark ? 'text-cream/70' : 'text-ink/60'}>New this period</span>
  const change = (now - before) / Math.abs(before)
  const flat = Math.abs(change) < 0.005
  const up = change > 0
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight
  const tone = flat ? (dark ? 'text-cream/60' : 'text-ink/55') : up ? (dark ? 'text-[#8fd6ae]' : 'text-palm') : dark ? 'text-[#f2a08f]' : 'text-[#b42318]'
  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap font-semibold ${tone}`}>
      <Icon className="size-3.5" strokeWidth={2.5} />
      <span className="tabular">{flat ? 'Flat' : `${Math.abs(Math.round(change * 100))}% ${up ? 'up' : 'down'}`}</span>
    </span>
  )
}

/* ── The statement band: the one loud thing on the page ── */
function Statement({ rep }: { rep: Report }) {
  const t = rep.totals
  const p = rep.previous
  const vs = rangeLabel(rep.previousRange.from, rep.previousRange.to)
  const stats = [
    { label: 'Revenue', value: compact(t.revenue), now: t.revenue, before: p.revenue },
    { label: 'Gross profit', value: compact(t.grossProfit), now: t.grossProfit, before: p.grossProfit, sub: `${pct(t.grossProfit, t.revenue)} margin` },
    { label: 'Orders', value: t.orders.toLocaleString('en-NG'), now: t.orders, before: p.orders, sub: `${t.units.toLocaleString('en-NG')} pieces` },
    { label: 'Average order', value: compact(t.aov), now: t.aov, before: p.aov },
  ]
  return (
    <section aria-label="Summary" className="relative overflow-hidden rounded-[28px] bg-espresso-deep text-cream">
      <div className="pointer-events-none absolute -right-24 -top-24 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(196,127,55,0.28),transparent_65%)]" />
      <div className="relative grid gap-8 p-6 md:p-8 xl:grid-cols-[1.1fr_1.4fr] xl:items-end">
        <div>
          <p className="text-[14px] text-cream/70">Net profit, {rangeLabel(rep.range.from, rep.range.to)}</p>
          <p className={`tabular mt-2 font-condensed text-[64px] font-extrabold leading-[0.9] tracking-[-0.01em] md:text-[88px] ${t.netProfit < 0 ? 'text-[#f2a08f]' : ''}`}>{signed(t.netProfit)}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
            <Delta now={t.netProfit} before={p.netProfit} dark />
            <span className="text-cream/55">vs {vs}</span>
            <span className="text-cream/40" aria-hidden>|</span>
            <span className="text-cream/75">{pct(t.netProfit, t.revenue)} of revenue kept</span>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-cream/10 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-espresso-deep/95 p-4">
              <dt className="text-[13px] text-cream/60">{s.label}</dt>
              <dd className="tabular mt-1.5 text-[22px] font-semibold leading-tight">{s.value}</dd>
              <dd className="mt-1.5 text-[12px]">
                <Delta now={s.now} before={s.before} dark />
              </dd>
              {s.sub && <dd className="mt-0.5 text-[12px] text-cream/50">{s.sub}</dd>}
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/* ── Main chart ── */
type Row = Report['series'][number] & { costs: number; label: string }

function ChartTip({ active, payload, group }: { active?: boolean; payload?: readonly { payload: Row }[]; group: Group }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="min-w-[220px] rounded-xl bg-ink px-4 py-3 text-[13px] text-cream shadow-xl">
      <p className="mb-2 font-semibold">{bucketLabel(d.date, group, true)}</p>
      {[
        { k: 'Revenue', v: d.revenue, c: C.revenue },
        { k: 'Costs', v: d.costs, c: C.costs },
        { k: 'Net profit', v: d.netProfit, c: C.profit },
      ].map((x) => (
        <p key={x.k} className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-2 text-cream/75">
            <i className="inline-block size-2.5 rounded-sm" style={{ background: x.c }} />
            {x.k}
          </span>
          <span className="tabular font-semibold">{signed(x.v)}</span>
        </p>
      ))}
      <p className="mt-2 border-t border-cream/15 pt-2 text-cream/60">
        {d.orders} {d.orders === 1 ? 'order' : 'orders'}, {d.units} pieces
      </p>
    </div>
  )
}

function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink/70">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          {i.line ? <i className="inline-block h-0.5 w-4 rounded-full" style={{ background: i.color }} /> : <i className="inline-block size-2.5 rounded-sm" style={{ background: i.color }} />}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

function MoneyChart({ rep }: { rep: Report }) {
  const reduce = useReducedMotion()
  const [view, setView] = useState<'money' | 'orders'>('money')
  const g = rep.range.group
  const rows: Row[] = rep.series.map((s) => ({ ...s, costs: s.revenue - s.netProfit, label: bucketLabel(s.date, g) }))
  const many = rows.length > 40
  const tick = { fill: AXIS, fontSize: 11 }

  return (
    <Card className="p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-semibold">{view === 'money' ? 'Money in, money out' : 'Orders'}</h2>
          <p className="mt-0.5 text-[13px] text-ink/55">
            {view === 'money' ? 'Costs are cost of goods, Paystack fees, courier costs and expenses.' : 'Paid orders, cancelled orders left out.'}
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-ink/[0.05] p-1" role="tablist">
          {(['money', 'orders'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${view === v ? 'bg-cream shadow-sm ring-1 ring-ink/10' : 'text-ink/65'}`}>
              {v === 'money' ? 'Revenue and profit' : 'Orders'}
            </button>
          ))}
        </div>
      </div>

      {view === 'money' && (
        <div className="mb-3">
          <Legend items={[{ label: 'Revenue', color: C.revenue }, { label: 'Costs', color: C.costs }, { label: 'Net profit', color: C.profit, line: true }]} />
        </div>
      )}

      <div className="h-[320px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          {view === 'money' ? (
            <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barGap={2} barCategoryGap={many ? '12%' : '22%'}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={18} interval="preserveStartEnd" />
              <YAxis tickFormatter={short} tick={tick} tickLine={false} axisLine={false} width={56} />
              <ReferenceLine y={0} stroke="rgba(31,22,17,0.35)" />
              <Tooltip cursor={{ fill: 'rgba(31,22,17,0.05)' }} content={(p) => <ChartTip {...(p as object)} group={g} />} />
              <Bar dataKey="revenue" name="Revenue" fill={C.revenue} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduce} />
              <Bar dataKey="costs" name="Costs" fill={C.costs} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduce} />
              <Line
                dataKey="netProfit"
                name="Net profit"
                type="monotone"
                stroke={C.profit}
                strokeWidth={2}
                dot={many ? false : { r: 4, fill: C.profit, stroke: '#fbf8f3', strokeWidth: 2 }}
                activeDot={{ r: 5, stroke: '#fbf8f3', strokeWidth: 2 }}
                isAnimationActive={!reduce}
              />
            </ComposedChart>
          ) : (
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barCategoryGap={many ? '12%' : '22%'}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={18} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={40} />
              <Tooltip
                cursor={{ fill: 'rgba(31,22,17,0.05)' }}
                content={({ active, payload }) => {
                  const d = active && payload?.[0] ? (payload[0].payload as Row) : null
                  return d ? (
                    <div className="rounded-xl bg-ink px-4 py-3 text-[13px] text-cream shadow-xl">
                      <p className="font-semibold">{bucketLabel(d.date, g, true)}</p>
                      <p className="tabular mt-1">
                        {d.orders} {d.orders === 1 ? 'order' : 'orders'}, {d.units} pieces
                      </p>
                      <p className="tabular text-cream/65">Average order {money(d.aov)}</p>
                    </div>
                  ) : null
                }}
              />
              <Bar dataKey="orders" fill={C.orders} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduce} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="sr-only">
        <table>
        <caption>Revenue, costs, net profit and orders by {g}</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>Revenue</th>
            <th>Costs</th>
            <th>Net profit</th>
            <th>Orders</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.date}>
              <td>{bucketLabel(r.date, g, true)}</td>
              <td>{r.revenue}</td>
              <td>{r.costs}</td>
              <td>{r.netProfit}</td>
              <td>{r.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
</div>
    </Card>
  )
}

/* ── Profit & loss statement ── */
function Pnl({ rep }: { rep: Report }) {
  const t = rep.totals
  const p = rep.previous
  type Line = { label: string; k: keyof PnlRow; minus?: boolean; total?: boolean; hint?: string }
  const lines: Line[] = [
    { label: 'Product sales', k: 'sales' },
    { label: 'Delivery charged', k: 'deliveryIn' },
    { label: 'Revenue', k: 'revenue', total: true },
    { label: 'Cost of goods', k: 'cogs', minus: true, hint: 'Pieces sold × cost price' },
    { label: 'Paystack fees', k: 'fees', minus: true },
    { label: 'Courier costs', k: 'deliveryOut', minus: true },
    { label: 'Gross profit', k: 'grossProfit', total: true },
    { label: 'Operating expenses', k: 'expenses', minus: true, hint: 'From the expense log below' },
    { label: 'Net profit', k: 'netProfit', total: true },
  ]
  return (
    <Card className="p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[17px] font-semibold">Profit and loss</h2>
        <p className="text-[13px] text-ink/55">Previous: {rangeLabel(rep.previousRange.from, rep.previousRange.to)}</p>
      </div>
      <table className="mt-4 w-full text-[14px]">
        <thead>
          <tr className="text-left text-[12px] text-ink/55">
            <th className="pb-2 font-medium">
              <span className="sr-only">Line</span>
            </th>
            <th className="pb-2 text-right font-medium">This period</th>
            <th className="hidden pb-2 text-right font-medium sm:table-cell">Previous</th>
            <th className="pb-2 pl-3 text-right font-medium">Change</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const v = t[l.k]
            const isNet = l.k === 'netProfit'
            return (
              <tr key={l.k} className={l.total ? `border-t border-ink/15 ${isNet ? 'text-[16px]' : ''}` : ''}>
                <td className={`py-2 ${l.total ? 'font-semibold' : 'pl-3 text-ink/75'}`}>
                  {l.minus && <span className="mr-1 text-ink/40">less</span>}
                  {l.label}
                  {l.hint && <span className="block text-[12px] text-ink/45">{l.hint}</span>}
                  {l.total && l.k !== 'revenue' && <span className="ml-2 text-[12px] font-medium text-ink/50">{pct(v, t.revenue)} margin</span>}
                </td>
                <td className={`tabular py-2 text-right ${l.total ? 'font-semibold' : ''} ${v < 0 ? 'text-[#b42318]' : ''}`}>{l.minus ? `(${money(v)})` : signed(v)}</td>
                <td className="tabular hidden py-2 text-right text-ink/55 sm:table-cell">{l.minus ? `(${money(p[l.k])})` : signed(p[l.k])}</td>
                <td className="py-2 pl-3 text-right text-[12px]">{l.minus ? <CostDelta now={v} before={p[l.k]} /> : <Delta now={v} before={p[l.k]} />}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}

/** For cost lines, going up is not good news, so show the direction without praising it. */
function CostDelta({ now, before }: { now: number; before: number }) {
  if (!before) return <span className="text-ink/45">—</span>
  const c = Math.round(((now - before) / before) * 100)
  return <span className="tabular font-medium text-ink/60">{c === 0 ? 'Flat' : `${Math.abs(c)}% ${c > 0 ? 'up' : 'down'}`}</span>
}

/* ── Where the money went ── */
function CostBreakdown({ rep }: { rep: Report }) {
  const t = rep.totals
  const rows = [
    { label: 'Cost of goods', amount: t.cogs },
    { label: 'Courier costs', amount: t.deliveryOut },
    { label: 'Paystack fees', amount: t.fees },
    ...rep.expensesByCategory.map((e) => ({ label: CATEGORY_LABEL[e.category], amount: e.amount })),
  ]
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)
  const total = rows.reduce((n, r) => n + r.amount, 0)
  const max = rows[0]?.amount ?? 1
  return (
    <Card className="p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[17px] font-semibold">Where the money went</h2>
        <p className="tabular text-[13px] text-ink/55">{money(total)} in total</p>
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-[14px] text-ink/55">No costs in this period.</p>
      ) : (
        <ul className="mt-5 space-y-3.5">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span>{r.label}</span>
                <span className="tabular">
                  {money(r.amount)} <span className="text-[12px] text-ink/50">{pct(r.amount, total)}</span>
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-ink/[0.06]">
                <div className="h-2 rounded-full" style={{ width: `${Math.max(1.5, (r.amount / max) * 100)}%`, background: C.costs }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ── Top products by profit ── */
function TopProducts({ rep }: { rep: Report }) {
  const max = Math.max(1, ...rep.topProducts.map((p) => p.profit))
  return (
    <Card className="overflow-hidden">
      <div className="flex items-baseline justify-between gap-4 p-5 pb-3 md:px-6">
        <h2 className="text-[17px] font-semibold">Most profitable pieces</h2>
        <p className="text-[13px] text-ink/55">Before fees, delivery and expenses</p>
      </div>
      {rep.topProducts.length === 0 ? (
        <Empty title="Nothing sold in this period" body="Pick a longer period to see which pieces earn the most." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[14px]">
            <thead>
              <tr className="border-y border-ink/10 text-left text-[12px] text-ink/55">
                <th className="px-5 py-2 font-medium md:px-6">Piece</th>
                <th className="px-3 py-2 text-right font-medium">Sold</th>
                <th className="px-3 py-2 text-right font-medium">Sales</th>
                <th className="px-3 py-2 text-right font-medium">Cost</th>
                <th className="px-5 py-2 text-right font-medium md:px-6">Profit and margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/[0.07]">
              {rep.topProducts.map((p) => (
                <tr key={p.name}>
                  <td className="px-5 py-3 font-medium md:px-6">{p.name}</td>
                  <td className="tabular px-3 py-3 text-right text-ink/70">{p.units}</td>
                  <td className="tabular px-3 py-3 text-right text-ink/70">{money(p.sales)}</td>
                  <td className="tabular px-3 py-3 text-right text-ink/70">{money(p.cogs)}</td>
                  <td className="px-5 py-3 md:px-6">
                    <div className="flex items-center justify-end gap-3">
                      <div className="hidden h-1.5 w-24 rounded-full bg-ink/[0.06] sm:block">
                        <div className="ml-auto h-1.5 rounded-full" style={{ width: `${(p.profit / max) * 100}%`, background: C.profit }} />
                      </div>
                      <span className="tabular w-24 text-right font-semibold">{money(p.profit)}</span>
                      <span className="tabular w-10 text-right text-[12px] text-ink/55">{pct(p.profit, p.sales)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

/* ── Expense log ── */
function ExpenseForm({ initial, onDone }: { initial: Expense | null; onDone: () => void }) {
  const qc = useQueryClient()
  const [date, setDate] = useState(initial ? lagosDay(initial.date) : lagosDay(new Date()))
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? 'ads')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [error, setError] = useState('')
  const m = useMutation({
    mutationFn: () => adminApi.saveExpense(initial?._id ?? null, { date, category, amount: Number(amount), note: note.trim() || undefined }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'report'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'expenses'] })
      onDone()
    },
    onError: (e: Error) => setError(e.message),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!Number(amount)) return setError('Enter the amount in naira.')
    setError('')
    m.mutate()
  }
  return (
    <form onSubmit={submit} className="space-y-5 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="ed">
          <input id="ed" type="date" value={date} max={lagosDay(new Date())} onChange={(e) => setDate(e.target.value)} className={inputCls} required />
        </Field>
        <Field label="Amount (₦)" htmlFor="ea" error={error || undefined}>
          <input id="ea" inputMode="numeric" value={amount ? Number(amount).toLocaleString('en-NG') : ''} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} className={`${inputCls} tabular`} aria-invalid={!!error} placeholder="120,000" />
        </Field>
      </div>
      <Field label="Category" htmlFor="ec">
        <select id="ec" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={inputCls}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Note" htmlFor="en" hint="Optional. For example: Instagram ads for Drop 04.">
        <input id="en" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={inputCls} />
      </Field>
      <p className="rounded-xl bg-ink/[0.04] p-3 text-[13px] text-ink/65">Don't log the cost of pieces you sold here. That comes from each product's cost price, so it would be counted twice.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={m.isPending}>{m.isPending ? 'Saving…' : initial ? 'Save expense' : 'Add expense'}</Button>
      </div>
    </form>
  )
}

function Expenses({ from, to }: { from: string; to: string }) {
  const qc = useQueryClient()
  const { data = [] } = useQuery({ queryKey: ['admin', 'expenses', from, to], queryFn: () => adminApi.expenses({ from, to }) })
  const [editing, setEditing] = useState<Expense | null | 'new'>(null)
  const [showAll, setShowAll] = useState(false)
  const del = useMutation({
    mutationFn: adminApi.deleteExpense,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'report'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'expenses'] })
    },
  })
  const list = showAll ? data : data.slice(0, 8)
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3 md:px-6">
        <div>
          <h2 className="text-[17px] font-semibold">Expenses</h2>
          <p className="text-[13px] text-ink/55">Rent, salaries, ads and anything else that isn't the cost of a piece.</p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus className="size-4" />
          Add expense
        </Button>
      </div>
      {data.length === 0 ? (
        <Empty title="No expenses in this period" body="Log rent, salaries and ad spend so net profit shows what you really kept." />
      ) : (
        <>
          <ul className="divide-y divide-ink/[0.07] border-t border-ink/10">
            {list.map((e) => (
              <li key={e._id} className="flex items-center gap-4 px-5 py-3 text-[14px] md:px-6">
                <span className="tabular w-14 shrink-0 text-ink/55 sm:w-20">{new Date(e.date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{CATEGORY_LABEL[e.category]}</span>
                  {e.note && <span className="block truncate text-[13px] text-ink/55">{e.note}</span>}
                </span>
                <span className="tabular font-semibold">{money(e.amount)}</span>
                <span className="flex shrink-0">
                  <button onClick={() => setEditing(e)} aria-label={`Edit ${CATEGORY_LABEL[e.category]} expense`} className="grid size-8 place-items-center rounded-full text-ink/55 hover:bg-ink/5 hover:text-ink">
                    <Pencil className="size-4" />
                  </button>
                  <button
                    onClick={() => confirm(`Delete this ${money(e.amount)} expense?`) && del.mutate(e._id)}
                    aria-label={`Delete ${CATEGORY_LABEL[e.category]} expense`}
                    className="grid size-8 place-items-center rounded-full text-ink/55 hover:bg-[#b42318]/10 hover:text-[#b42318]"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          {data.length > 8 && (
            <button onClick={() => setShowAll(!showAll)} className="w-full border-t border-ink/10 py-3 text-[13px] font-semibold hover:bg-ink/[0.02]">
              {showAll ? 'Show fewer' : `Show all ${data.length} expenses`}
            </button>
          )}
        </>
      )}
      <Drawer open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add an expense' : 'Edit expense'}>
        {editing !== null && <ExpenseForm key={editing === 'new' ? 'new' : editing._id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Drawer>
    </Card>
  )
}

/* ── CSV export of the current view ── */
function exportCsv(rep: Report) {
  const head = ['Period start', 'Orders', 'Pieces', 'Product sales', 'Delivery charged', 'Revenue', 'Cost of goods', 'Paystack fees', 'Courier costs', 'Gross profit', 'Expenses', 'Net profit']
  const line = (d: string, r: PnlRow) => [d, r.orders, r.units, r.sales, r.deliveryIn, r.revenue, r.cogs, r.fees, r.deliveryOut, r.grossProfit, r.expenses, r.netProfit].join(',')
  const csv = [head.join(','), ...rep.series.map((r) => line(r.date, r)), line('Total', rep.totals)].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = `dera-sales-${rep.range.from}-to-${rep.range.to}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function Sales() {
  const isAdmin = useStaffAuth((s) => s.user?.role === 'admin')
  return isAdmin ? <SalesAndProfit /> : <SalesOnly />
}

/* ── Support staff: the sales side only. The API leaves out costs, fees, expenses and profit. ── */
function SalesBand({ rep }: { rep: SalesReport }) {
  const t = rep.totals
  const p = rep.previous
  const stats = [
    { label: 'Product sales', value: compact(t.sales), now: t.sales, before: p.sales },
    { label: 'Delivery charged', value: compact(t.deliveryIn), now: t.deliveryIn, before: p.deliveryIn },
    { label: 'Orders', value: t.orders.toLocaleString('en-NG'), now: t.orders, before: p.orders, sub: `${t.units.toLocaleString('en-NG')} pieces` },
    { label: 'Average order', value: compact(t.aov), now: t.aov, before: p.aov },
  ]
  return (
    <section aria-label="Summary" className="relative overflow-hidden rounded-[28px] bg-espresso-deep text-cream">
      <div className="pointer-events-none absolute -right-24 -top-24 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(196,127,55,0.28),transparent_65%)]" />
      <div className="relative grid gap-8 p-6 md:p-8 xl:grid-cols-[1.1fr_1.4fr] xl:items-end">
        <div>
          <p className="text-[14px] text-cream/70">Revenue, {rangeLabel(rep.range.from, rep.range.to)}</p>
          <p className="tabular mt-2 font-condensed text-[64px] font-extrabold leading-[0.9] tracking-[-0.01em] md:text-[88px]">{money(t.revenue)}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
            <Delta now={t.revenue} before={p.revenue} dark />
            <span className="text-cream/55">vs {rangeLabel(rep.previousRange.from, rep.previousRange.to)}</span>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-cream/10 md:grid-cols-4 xl:grid-cols-2">
          {stats.map((s) => (
            <div key={s.label} className="bg-espresso-deep/95 p-4">
              <dt className="text-[13px] text-cream/60">{s.label}</dt>
              <dd className="tabular mt-1.5 text-[22px] font-semibold leading-tight">{s.value}</dd>
              <dd className="mt-1.5 text-[12px]">
                <Delta now={s.now} before={s.before} dark />
              </dd>
              {s.sub && <dd className="mt-0.5 text-[12px] text-cream/50">{s.sub}</dd>}
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function SalesChart({ rep }: { rep: SalesReport }) {
  const reduce = useReducedMotion()
  const [view, setView] = useState<'revenue' | 'orders'>('revenue')
  const g = rep.range.group
  const rows = rep.series.map((s) => ({ ...s, label: bucketLabel(s.date, g) }))
  const many = rows.length > 40
  const tick = { fill: AXIS, fontSize: 11 }
  return (
    <Card className="p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-semibold">{view === 'revenue' ? 'Revenue' : 'Orders'}</h2>
          <p className="mt-0.5 text-[13px] text-ink/55">Paid orders, cancelled orders left out. Revenue includes delivery charged.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-ink/[0.05] p-1" role="tablist">
          {(['revenue', 'orders'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${view === v ? 'bg-cream shadow-sm ring-1 ring-ink/10' : 'text-ink/65'}`}>
              {v === 'revenue' ? 'Revenue' : 'Orders'}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[320px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barCategoryGap={many ? '12%' : '22%'}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={18} interval="preserveStartEnd" />
            <YAxis tickFormatter={view === 'revenue' ? short : undefined} allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={view === 'revenue' ? 56 : 40} />
            <Tooltip
              cursor={{ fill: 'rgba(31,22,17,0.05)' }}
              content={({ active, payload }) => {
                const d = active && payload?.[0] ? (payload[0].payload as (typeof rows)[number]) : null
                return d ? (
                  <div className="min-w-[200px] rounded-xl bg-ink px-4 py-3 text-[13px] text-cream shadow-xl">
                    <p className="mb-1 font-semibold">{bucketLabel(d.date, g, true)}</p>
                    <p className="tabular flex justify-between gap-6"><span className="text-cream/70">Revenue</span>{money(d.revenue)}</p>
                    <p className="tabular flex justify-between gap-6"><span className="text-cream/70">Product sales</span>{money(d.sales)}</p>
                    <p className="mt-2 border-t border-cream/15 pt-2 text-cream/60">
                      {d.orders} {d.orders === 1 ? 'order' : 'orders'}, {d.units} pieces
                    </p>
                  </div>
                ) : null
              }}
            />
            <Bar dataKey={view} fill={view === 'revenue' ? C.revenue : C.orders} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduce} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>Revenue and orders by {g}</caption>
          <thead>
            <tr>
              <th>Period</th>
              <th>Revenue</th>
              <th>Orders</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.date}>
                <td>{bucketLabel(r.date, g, true)}</td>
                <td>{r.revenue}</td>
                <td>{r.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function BestSellers({ rep }: { rep: SalesReport }) {
  const max = Math.max(1, ...rep.topProducts.map((p) => p.sales))
  return (
    <Card className="overflow-hidden">
      <div className="p-5 pb-3 md:px-6">
        <h2 className="text-[17px] font-semibold">Best sellers</h2>
      </div>
      {rep.topProducts.length === 0 ? (
        <Empty title="Nothing sold in this period" body="Pick a longer period to see which pieces sell the most." />
      ) : (
        <table className="w-full text-[14px]">
          <thead>
            <tr className="border-y border-ink/10 text-left text-[12px] text-ink/55">
              <th className="px-5 py-2 font-medium md:px-6">Piece</th>
              <th className="px-3 py-2 text-right font-medium">Sold</th>
              <th className="px-5 py-2 text-right font-medium md:px-6">Sales</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/[0.07]">
            {rep.topProducts.map((p) => (
              <tr key={p.name}>
                <td className="px-5 py-3 font-medium md:px-6">{p.name}</td>
                <td className="tabular px-3 py-3 text-right text-ink/70">{p.units}</td>
                <td className="px-5 py-3 md:px-6">
                  <div className="flex items-center justify-end gap-3">
                    <div className="hidden h-1.5 w-28 rounded-full bg-ink/[0.06] sm:block">
                      <div className="ml-auto h-1.5 rounded-full" style={{ width: `${(p.sales / max) * 100}%`, background: C.revenue }} />
                    </div>
                    <span className="tabular w-28 text-right font-semibold">{money(p.sales)}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}

function exportSalesCsv(rep: SalesReport) {
  const head = ['Period start', 'Orders', 'Pieces', 'Product sales', 'Delivery charged', 'Revenue', 'Average order']
  const line = (d: string, r: SalesReport['totals']) => [d, r.orders, r.units, r.sales, r.deliveryIn, r.revenue, r.aov].join(',')
  const csv = [head.join(','), ...rep.series.map((r) => line(r.date, r)), line('Total', rep.totals)].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = `dera-sales-${rep.range.from}-to-${rep.range.to}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

function SalesOnly() {
  const r = useRange()
  const { data, isFetching, error } = useQuery({
    queryKey: ['admin', 'report', 'sales', r.from, r.to, r.group],
    queryFn: () => adminApi.report({ from: r.from, to: r.to, group: r.group }) as Promise<SalesReport>,
    placeholderData: (prev) => prev,
  })
  const rep = data && 'scope' in data ? data : undefined
  const invalid = daysBetween(r.from, r.to) < 0
  return (
    <div className="space-y-6">
      <PageHead
        title="Sales"
        body="What came in from paid orders, in Lagos time."
        actions={
          rep && (
            <Button variant="ghost" onClick={() => exportSalesCsv(rep)}>
              <Download className="size-4" />
              Download CSV
            </Button>
          )
        }
      />
      <Controls r={r} />
      {invalid && <p className="text-[14px] font-medium text-[#b42318]">The start date must be before the end date.</p>}
      {error && <p className="text-[14px] font-medium text-[#b42318]">{(error as Error).message}</p>}
      {!rep ? (
        <p className="py-20 text-center text-ink/50">Adding it all up…</p>
      ) : (
        <div className={`space-y-6 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          <SalesBand rep={rep} />
          <SalesChart rep={rep} />
          <BestSellers rep={rep} />
        </div>
      )}
    </div>
  )
}

function SalesAndProfit() {
  const r = useRange()
  const { data: rep, isFetching, error } = useQuery({
    queryKey: ['admin', 'report', r.from, r.to, r.group],
    queryFn: () => adminApi.report({ from: r.from, to: r.to, group: r.group }) as Promise<Report>,
    placeholderData: (prev) => prev,
  })
  const invalid = useMemo(() => daysBetween(r.from, r.to) < 0, [r.from, r.to])

  return (
    <div className="space-y-6">
      <PageHead
        title="Sales and profit"
        body="What came in, what it cost, and what you kept. Paid orders only, in Lagos time."
        actions={
          rep && (
            <Button variant="ghost" onClick={() => exportCsv(rep)}>
              <Download className="size-4" />
              Download CSV
            </Button>
          )
        }
      />
      <Controls r={r} />

      {invalid && <p className="text-[14px] font-medium text-[#b42318]">The start date must be before the end date.</p>}
      {error && <p className="text-[14px] font-medium text-[#b42318]">{(error as Error).message}</p>}
      {!rep ? (
        <p className="py-20 text-center text-ink/50">Adding it all up…</p>
      ) : (
        <div className={`space-y-6 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {rep.missingCostLines > 0 && (
            <p className="flex items-start gap-2 rounded-2xl bg-[#f5e3c4] px-4 py-3 text-[14px] text-[#7a4a12]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                {rep.missingCostLines} sold {rep.missingCostLines === 1 ? 'item has' : 'items have'} no cost price, so profit looks higher than it is.{' '}
                <Link to="/admin/products" className="font-semibold underline underline-offset-4">
                  Add cost prices
                </Link>
              </span>
            </p>
          )}
          <Statement rep={rep} />
          <MoneyChart rep={rep} />
          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            <Pnl rep={rep} />
            <CostBreakdown rep={rep} />
          </div>
          <TopProducts rep={rep} />
          <Expenses from={r.from} to={r.to} />
        </div>
      )}
    </div>
  )
}
