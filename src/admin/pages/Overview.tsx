import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStaffAuth } from '../../lib/stores'
import { Link } from 'react-router-dom'
import { adminApi, type Stats } from '../api'
import { ago, Card, money, PageHead, StatusPill } from '../ui'

const short = (n: number) => (n >= 1_000_000 ? `₦${(n / 1_000_000).toFixed(1)}m` : n >= 1000 ? `₦${Math.round(n / 1000)}k` : `₦${n}`)
const dayLabel = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

/** Revenue per day, last 30 days. One series, so no legend; hover for the day's numbers; table for screen readers. */
function RevenueChart({ series }: { series: Stats['series'] }) {
  const reduce = useReducedMotion()
  const rows = series.map((d) => ({ ...d, label: dayLabel(d.date) }))
  return (
    <div>
      <div className="h-[240px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c47f37" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#c47f37" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="rgba(31,22,17,0.08)" />
            <XAxis dataKey="label" tick={{ fill: 'rgba(31,22,17,0.55)', fontSize: 11 }} tickLine={false} axisLine={{ stroke: 'rgba(31,22,17,0.08)' }} minTickGap={24} />
            <YAxis tickFormatter={short} tick={{ fill: 'rgba(31,22,17,0.55)', fontSize: 11 }} tickLine={false} axisLine={false} width={52} />
            <Tooltip
              cursor={{ stroke: 'rgba(31,22,17,0.3)', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                const d = active && payload?.[0] ? (payload[0].payload as (typeof rows)[number]) : null
                return d ? (
                  <div className="rounded-xl bg-ink px-3 py-2 text-[12px] text-cream shadow-lg">
                    <p className="font-semibold">{d.label}</p>
                    <p className="tabular">
                      {money(d.revenue)}, {d.orders} {d.orders === 1 ? 'order' : 'orders'}
                    </p>
                  </div>
                ) : null
              }}
            />
            <Area type="monotone" dataKey="revenue" stroke="#c47f37" strokeWidth={2} fill="url(#rev-fill)" activeDot={{ r: 5, fill: '#c47f37', stroke: '#fbf8f3', strokeWidth: 2 }} isAnimationActive={!reduce} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="sr-only">
        <table>
        <caption>Revenue per day</caption>
        <tbody>
          {series.map((d) => (
            <tr key={d.date}>
              <td>{d.date}</td>
              <td>{d.revenue}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
</div>
    </div>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="text-[13px] text-ink/60">{label}</p>
      <p className="tabular mt-2 font-condensed text-[34px] font-bold leading-none">{value}</p>
      {sub && <p className="mt-2 text-[13px] text-ink/55">{sub}</p>}
    </Card>
  )
}

export default function Overview() {
  const { data: s } = useQuery({ queryKey: ['admin', 'stats'], queryFn: adminApi.stats })
  const { data: recent } = useQuery({ queryKey: ['admin', 'orders', { page: 1 }], queryFn: () => adminApi.orders({ page: 1 }) })
  const isAdmin = useStaffAuth((a) => a.user?.role === 'admin')
  if (!s) return <p className="py-20 text-center text-ink/50">Loading the numbers…</p>
  const toPack = s.byStatus.paid ?? 0
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="space-y-8">
      <PageHead title={greeting} body={toPack ? `${toPack} ${toPack === 1 ? 'order is' : 'orders are'} paid and waiting to be packed.` : 'Every paid order has been packed. Nice.'} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Sales today" value={money(s.today.revenue)} sub={`${s.today.orders} ${s.today.orders === 1 ? 'order' : 'orders'}`} />
        <Tile label="Sales, last 30 days" value={money(s.last30.revenue)} sub={`${s.last30.orders} orders`} />
        <Tile label="Average order" value={money(s.last30.aov)} sub="Last 30 days" />
        <Tile label="Newsletter subscribers" value={s.subscribers.toLocaleString('en-NG')} sub={`${s.pendingPosts} community posts to review`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card className="p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <div>
              <h2 className="font-semibold">Revenue per day</h2>
              <p className="text-[13px] text-ink/55">Last 30 days, paid orders</p>
            </div>
            {isAdmin && (
              <Link to="/admin/sales" className="text-[13px] font-semibold underline underline-offset-4">
                Profit and loss
              </Link>
            )}
          </div>
          <RevenueChart series={s.series} />
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Orders by stage</h2>
          <ul className="mt-4 space-y-2.5">
            {(['paid', 'packed', 'dispatched', 'out_for_delivery', 'delivered', 'cancelled'] as const).map((k) => (
              <li key={k}>
                <Link to={`/admin/orders?status=${k}`} className="flex items-center justify-between gap-3 rounded-lg px-1 py-0.5 hover:bg-ink/[0.03]">
                  <StatusPill status={k} />
                  <span className="tabular font-semibold">{s.byStatus[k] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Latest orders</h2>
            <Link to="/admin/orders" className="text-[13px] font-semibold underline underline-offset-4">All orders</Link>
          </div>
          <ul className="mt-3 divide-y divide-ink/[0.08]">
            {recent?.orders.slice(0, 6).map((o) => (
              <li key={o._id}>
                <Link to={`/admin/orders?open=${o._id}`} className="flex items-center gap-4 py-3 text-[14px] hover:bg-ink/[0.02]">
                  <span className="tabular w-20 font-semibold">{o.orderNo}</span>
                  <span className="min-w-0 flex-1 truncate">{o.customer.name}</span>
                  <span className="hidden text-ink/55 sm:block">{ago(o.createdAt)}</span>
                  <StatusPill status={o.status} />
                  <span className="tabular w-24 text-right">{money(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="font-semibold">Best sellers, 30 days</h2>
            <ol className="mt-3 space-y-2 text-[14px]">
              {s.topProducts.map((p) => (
                <li key={p.name} className="flex justify-between gap-3">
                  <span className="truncate">{p.name}</span>
                  <span className="tabular shrink-0 text-ink/60">{p.units} sold</span>
                </li>
              ))}
            </ol>
          </Card>
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-4 text-[#b54708]" />
              Running low
            </h2>
            {s.lowStock.length === 0 ? (
              <p className="mt-2 text-[14px] text-ink/60">Every size has more than 3 in stock.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-[14px]">
                {s.lowStock.map((l) => (
                  <li key={l.slug + l.size} className="flex justify-between gap-3">
                    <Link to={`/admin/products?edit=${l.slug}`} className="truncate hover:underline">{l.name}, {l.size}</Link>
                    <span className={`tabular shrink-0 font-semibold ${l.stock === 0 ? 'text-[#b42318]' : 'text-[#b54708]'}`}>{l.stock === 0 ? 'Sold out' : `${l.stock} left`}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
