import catalog from '../mock/catalog.json'
import { API_URL, ApiError, DEMO, demoMeta, demoSlides, demoTaxonomy } from '../lib/api'
import { uploadToCloudinary, type UploadPurpose } from './upload'
import { useStaffAuth } from '../lib/stores'
import { addDays, bucketStart, daysBetween, lagosDay, nextBucket, paystackFee, withProfit, type Expense, type ExpenseCategory, type Group, type Report, type SalesReport, toSalesReport } from './finance'
import type { CampaignSlide, OrderStatus, Product, ShippingMethod, Taxonomy } from '../lib/types'

/* ── Types ─────────────────────────────────────────── */
export interface AdminOrder {
  _id: string
  orderNo: string
  customer: { name: string; email: string; phone: string }
  shipping: { method: ShippingMethod; address?: string; city?: string; state?: string; country: string; fee: number; rider?: string; trackingUrl?: string; cost?: number }
  items: { name: string; slug: string; colour?: string; size: string; qty: number; unitPrice: number; unitCost?: number }[]
  subtotal: number
  total: number
  displayCurrency: string
  status: OrderStatus
  events: { status: OrderStatus; note?: string; at: string }[]
  /** Emails sent to the customer about this order. */
  emails?: { type: string; to: string; ok: boolean; at: string }[]
  payment: { reference: string; channel?: string; paidAt?: string; fee?: number }
  source: 'web' | 'whatsapp'
  createdAt: string
}

export interface Stats {
  today: { revenue: number; orders: number }
  last30: { revenue: number; orders: number; aov: number }
  series: { date: string; revenue: number; orders: number }[]
  byStatus: Partial<Record<OrderStatus, number>>
  topProducts: { name: string; units: number; revenue: number }[]
  lowStock: { slug: string; name: string; size: string; stock: number }[]
  subscribers: number
  pendingPosts: number
}

export interface AdminDrop {
  _id: string
  name: string
  description?: string
  opensAt: string
  pieces?: number
  products: string[]
  reminders: { email: number }
}

export interface AdminPost {
  _id: string
  handle: string
  place?: string
  caption?: string
  imageUrl: string
  status: 'pending' | 'approved' | 'rejected'
  featured: boolean
  likeCount: number
  products: { name: string; slug: string }[]
  createdAt: string
  art?: { bg: string; fill: string; garment: Product['type'] }
}

export interface Customer {
  email: string
  name: string
  phone: string
  country: string
  orders: number
  spent: number
  lastOrderAt: string
  hasAccount: boolean
}

export interface Conversation {
  conversationId: string
  lastText: string
  lastFrom: 'customer' | 'agent' | 'bot'
  lastAt: string
  count: number
}
export interface ChatMsg {
  _id: string
  conversationId: string
  from: 'customer' | 'agent' | 'bot'
  text: string
  agentName?: string
  createdAt: string
}

/* ── HTTP ──────────────────────────────────────────── */
async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const token = useStaffAuth.getState().token
  const res = await fetch(`${API_URL}/api/admin${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init?.headers },
  })
  const body = await res.json().catch(() => ({}))
  if (res.status === 401 && token) {
    // Signed out, deactivated or removed by an admin: drop the session so the sign-in screen shows, with the reason.
    useStaffAuth.getState().signOut()
    staffNotice = body.error ?? null
  }
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'Request failed', body.details)
  return body as T
}
/** Why the last staff session ended, shown once on the sign-in screen. */
export let staffNotice: string | null = null
export const takeStaffNotice = () => {
  const n = staffNotice
  staffNotice = null
  return n
}
const isSupport = () => useStaffAuth.getState().user?.role === 'support'
const noCost = <T extends { costPrice?: number }>(p: T): T => (isSupport() ? { ...p, costPrice: undefined } : p)
const noOrderCost = <T extends AdminOrder>(o: T): T => (isSupport() ? { ...o, items: o.items.map((i) => ({ ...i, unitCost: undefined })), payment: o.payment ? { ...o.payment, fee: undefined } : o.payment } : o)
const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) })

/* ── Demo store (in memory, so edits persist while the preview is open) ── */
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms))
let seed = 7
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]

const demo = (() => {
  const products: Product[] = catalog.products.map(
    (p, i) => ({ ...p, _id: `p${i + 1}`, active: true, costPrice: Math.round((p.price * (0.34 + (i % 5) * 0.025)) / 500) * 500 }) as Product & { active: boolean },
  )
  const names = ['Tolu Bakare', 'Kemi Adeyemi', 'Obinna Eze', 'Ada Nwosu', 'Segun Alabi', 'Zara Adeyemi', 'Ifeanyi Okafor', 'Bisi Lawal', 'Chidi Obi', 'Funmi Ade', 'Musa Bello', 'Ngozi Uche', 'Damilare Ojo', 'Amaka Eze', 'Tunde Bello']
  const cities: [string, string, string, ShippingMethod][] = [
    ['Gbagada', 'Lagos', 'NG', 'lagos'],
    ['Lekki', 'Lagos', 'NG', 'lagos'],
    ['Ikeja', 'Lagos', 'NG', 'lagos'],
    ['Abuja', 'FCT', 'NG', 'nigeria'],
    ['Port Harcourt', 'Rivers', 'NG', 'nigeria'],
    ['London', 'Greater London', 'GB', 'international'],
    ['Houston', 'Texas', 'US', 'international'],
  ]
  const flow: OrderStatus[] = ['paid', 'packed', 'dispatched', 'out_for_delivery', 'delivered']
  const orders: AdminOrder[] = []
  const COURIER: Record<ShippingMethod, number> = { lagos: 2500, nigeria: 4500, pickup: 0, international: 38000 }
  // About two years of trading, growing over time, busier at weekends and in December.
  const HISTORY = 760
  let n = 0
  for (let daysAgo = HISTORY; daysAgo >= 0; daysAgo--) {
    const day = new Date(Date.now() - daysAgo * 86400_000)
    const growth = 0.45 + 1.75 * (1 - daysAgo / HISTORY)
    const weekend = [0, 5, 6].includes(day.getDay()) ? 1.35 : 0.85
    const season = day.getMonth() === 11 ? 1.6 : day.getMonth() === 0 ? 0.75 : 1
    let expected = growth * weekend * season
    while (expected > 0) {
      if (rand() < Math.min(1, expected)) {
        const i = n++
        const created = new Date(day.getTime() - Math.floor(rand() * 10) * 3600_000)
        const count = 1 + Math.floor(rand() * 3)
        const items = Array.from({ length: count }, () => {
          const p = pick(products)
          return { name: p.name, slug: p.slug, colour: pick(p.colours).name, size: pick(p.sizes).label, qty: rand() > 0.85 ? 2 : 1, unitPrice: p.price, unitCost: p.costPrice }
        })
        const subtotal = items.reduce((s, x) => s + x.qty * x.unitPrice, 0)
        const [city, state, country, method] = pick(cities)
        const fee = method === 'lagos' ? (subtotal >= 100000 ? 0 : 3500) : method === 'nigeria' ? 6000 : 45000
        const progress = daysAgo > 4 ? 4 : daysAgo > 2 ? 3 : daysAgo > 1 ? 2 : daysAgo === 1 ? 1 : 0
        const status: OrderStatus = rand() < 0.03 ? 'cancelled' : flow[progress]
        const name = pick(names)
        const events = flow.slice(0, progress + 1).map((s, k) => ({ status: s, note: k === 0 ? `Paid by ${pick(['card', 'bank transfer', 'USSD', 'Apple Pay'])}` : undefined, at: new Date(created.getTime() + k * 7 * 3600_000).toISOString() }))
        orders.push({
          _id: `o${i}`,
          orderNo: `DR-${24000 + i}`,
          customer: { name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: `080${30000000 + Math.floor(rand() * 9999999)}` },
          shipping: {
            method,
            address: `${10 + Math.floor(rand() * 80)} ${pick(['Awolowo Road', 'Admiralty Way', 'Allen Avenue', 'Adeola Odeku', 'Peckham Rye', 'Westheimer Rd'])}`,
            city,
            state,
            country,
            fee,
            rider: progress >= 3 ? pick(['Emeka', 'Sodiq', 'Kunle']) : undefined,
            cost: progress >= 2 ? COURIER[method] : undefined,
          },
          items,
          subtotal,
          total: subtotal + fee,
          displayCurrency: country === 'GB' ? 'GBP' : country === 'US' ? 'USD' : 'NGN',
          status,
          events: status === 'cancelled' ? [...events, { status: 'cancelled', note: 'Customer asked to cancel', at: created.toISOString() }] : events,
          emails: (status === 'cancelled' ? [...events, { status: 'cancelled' as OrderStatus, at: created.toISOString() }] : events)
            .filter((e) => e.status === 'paid' || emailsFor(e.status, method))
            .map((e) => ({ type: e.status === 'paid' ? 'order_confirmed' : e.status, to: `${name.split(' ')[0].toLowerCase()}@example.com`, ok: true, at: e.at })),
          payment: { reference: `DR-${24000 + i}-x`, channel: 'card', paidAt: created.toISOString(), fee: paystackFee(subtotal + fee, method === 'international') },
          source: rand() > 0.75 ? 'whatsapp' : 'web',
          createdAt: created.toISOString(),
        })
      }
      expected -= 1
    }
  }
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const campaigns = demoSlides
  const opens = new Date()
  opens.setUTCHours(18, 0, 0, 0)
  opens.setUTCDate(opens.getUTCDate() + ((5 - opens.getUTCDay() + 7) % 7 || 7))
  const drops: AdminDrop[] = [
    { _id: 'd1', name: catalog.drop.name, description: catalog.drop.description, opensAt: opens.toISOString(), pieces: catalog.drop.pieces, products: products.filter((p) => catalog.drop.productSlugs.includes(p.slug)).map((p) => p._id), reminders: { email: 268 } },
  ]
  const posts: AdminPost[] = [
    ...catalog.posts.map((p, i) => ({
      _id: `post${i}`,
      handle: p.handle,
      place: p.place,
      caption: p.caption,
      imageUrl: '',
      status: 'approved' as const,
      featured: i === 0,
      likeCount: 12 + i * 7,
      products: products.filter((x) => x.slug === p.product).map((x) => ({ name: x.name, slug: x.slug })),
      createdAt: new Date(Date.now() - (i + 3) * 86400_000).toISOString(),
      art: p.art as AdminPost['art'],
    })),
    ...[
      ['@dami.fits', 'Ibadan', 'First Dera hoodie, not the last.', 'surulere-heavyweight-hoodie', { bg: '#3b2a20', fill: '#efe6d8', garment: 'hoodie' }],
      ['@ngozi.u', 'Enugu', 'Jorts for the road trip.', 'vi-denim-jorts', { bg: '#ece2d3', fill: '#5a6b7f', garment: 'jorts' }],
      ['@musa_b', 'Kano', 'Stone cargos, every day this week.', 'lekki-cargo-pant', { bg: '#e6dccb', fill: '#b9aa96', garment: 'cargo' }],
    ].map(([handle, place, caption, slug, art], i) => ({
      _id: `pend${i}`,
      handle: handle as string,
      place: place as string,
      caption: caption as string,
      imageUrl: '',
      status: 'pending' as const,
      featured: false,
      likeCount: 0,
      products: products.filter((x) => x.slug === slug).map((x) => ({ name: x.name, slug: x.slug })),
      createdAt: new Date(Date.now() - i * 3600_000).toISOString(),
      art: art as AdminPost['art'],
    })),
  ]
  const t = (m: number) => new Date(Date.now() - m * 60_000).toISOString()
  const chats: ChatMsg[] = [
    { _id: 'm1', conversationId: 'guest-7f2a91c3', from: 'customer', text: 'Hi, does the Third Mainland hoodie run big?', createdAt: t(42) },
    { _id: 'm2', conversationId: 'guest-7f2a91c3', from: 'agent', agentName: 'Ifeoma', text: 'It is oversized. If you want a regular fit, size down.', createdAt: t(38) },
    { _id: 'm3', conversationId: 'guest-7f2a91c3', from: 'customer', text: 'Okay, I wear L usually. M then?', createdAt: t(6) },
    { _id: 'm4', conversationId: 'user-u88', from: 'customer', text: 'My order DR-24898 says dispatched since yesterday. When will it get to Abuja?', createdAt: t(18) },
    { _id: 'm5', conversationId: 'guest-c0d3e1aa', from: 'customer', text: 'Do you ship to Canada?', createdAt: t(130) },
    { _id: 'm6', conversationId: 'guest-c0d3e1aa', from: 'agent', agentName: 'Ifeoma', text: 'Yes, by DHL in 5 to 10 days. Pick Canada at checkout.', createdAt: t(120) },
  ]
  // Running costs over the same two years.
  const expenses: Expense[] = []
  const today = lagosDay(new Date())
  const add = (date: string, category: ExpenseCategory, amount: number, note: string) =>
    date <= today && expenses.push({ _id: `e${expenses.length}`, date: `${date}T12:00:00+01:00`, category, amount: Math.round(amount / 500) * 500, note })
  for (let m = 25; m >= 0; m--) {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - m)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const later = 1 - m / 25
    add(`${ym}-01`, 'rent', 350000, 'Office rent')
    add(`${ym}-05`, 'software', 38000 + later * 20000, 'Domain, email, Cloudinary')
    add(`${ym}-10`, 'packaging', 60000 + rand() * 60000, 'Boxes, tissue, mailers')
    add(`${ym}-27`, 'salaries', 900000 + Math.round(later * 3) * 150000, 'Team')
    if (m % 3 === 0) add(`${ym}-15`, 'photography', 250000 + rand() * 150000, 'Campaign shoot')
    if (rand() > 0.6) add(`${ym}-19`, 'production', 80000 + rand() * 120000, 'Samples for the next drop')
    for (const w of [3, 11, 18, 25]) add(`${ym}-${String(w).padStart(2, '0')}`, 'ads', (40000 + rand() * 90000) * (0.8 + later), 'Instagram and TikTok ads')
  }
  expenses.sort((a, b) => b.date.localeCompare(a.date))

  return { products, orders, campaigns, drops, posts, chats, expenses, subscribers: 1284 }
})()

/** The same report the API builds, computed from the in-memory demo data. */
function demoReport(from: string, to: string, group: Group): Report {
  const PAID: OrderStatus[] = ['paid', 'packed', 'dispatched', 'out_for_delivery', 'delivered']
  const span = daysBetween(from, to) + 1
  const prevTo = addDays(from, -1)
  const prevFrom = addDays(prevTo, -(span - 1))

  const summarise = (f: string, t: string) => {
    const orders = demo.orders.filter((o) => PAID.includes(o.status) && o.payment.paidAt && lagosDay(o.payment.paidAt) >= f && lagosDay(o.payment.paidAt) <= t)
    const expenses = demo.expenses.filter((e) => lagosDay(e.date) >= f && lagosDay(e.date) <= t)
    const empty = () => ({ orders: 0, units: 0, sales: 0, deliveryIn: 0, cogs: 0, fees: 0, deliveryOut: 0, expenses: 0 })
    const rows = new Map<string, ReturnType<typeof empty>>()
    for (let b = bucketStart(f, group); b <= t; b = nextBucket(b, group)) rows.set(b, empty())
    let missing = 0
    for (const o of orders) {
      const r = rows.get(bucketStart(lagosDay(o.payment.paidAt!), group))!
      r.orders++
      for (const i of o.items) {
        r.units += i.qty
        r.sales += i.qty * i.unitPrice
        r.cogs += i.qty * (i.unitCost ?? 0)
        if (i.unitCost == null) missing++
      }
      r.deliveryIn += o.shipping.fee
      r.fees += o.payment.fee ?? 0
      r.deliveryOut += o.shipping.cost ?? 0
    }
    for (const e of expenses) rows.get(bucketStart(lagosDay(e.date), group))!.expenses += e.amount
    const series = [...rows.entries()].map(([date, r]) => withProfit({ date, ...r }))
    const keys = ['orders', 'units', 'sales', 'deliveryIn', 'cogs', 'fees', 'deliveryOut', 'expenses'] as const
    const totals = withProfit(Object.fromEntries(keys.map((k) => [k, series.reduce((n, r) => n + r[k], 0)])) as ReturnType<typeof empty>)

    const cats = new Map<ExpenseCategory, number>()
    expenses.forEach((e) => cats.set(e.category, (cats.get(e.category) ?? 0) + e.amount))
    const prods = new Map<string, { units: number; sales: number; cogs: number }>()
    orders.forEach((o) =>
      o.items.forEach((i) => {
        const p = prods.get(i.name) ?? { units: 0, sales: 0, cogs: 0 }
        p.units += i.qty
        p.sales += i.qty * i.unitPrice
        p.cogs += i.qty * (i.unitCost ?? 0)
        prods.set(i.name, p)
      }),
    )
    return {
      series,
      totals,
      missingCostLines: missing,
      expensesByCategory: [...cats.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
      topProducts: [...prods.entries()].map(([name, p]) => ({ name, ...p, profit: p.sales - p.cogs })).sort((a, b) => b.profit - a.profit).slice(0, 8),
    }
  }
  const current = summarise(from, to)
  return { range: { from, to, group }, previousRange: { from: prevFrom, to: prevTo }, ...current, previous: summarise(prevFrom, prevTo).totals }
}

function demoStats(): Stats {
  const PAID: OrderStatus[] = ['paid', 'packed', 'dispatched', 'out_for_delivery', 'delivered']
  const paid = demo.orders.filter((o) => PAID.includes(o.status))
  const key = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
  const series = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 86400_000)
    const day = paid.filter((o) => key(new Date(o.payment.paidAt!)) === key(d))
    return { date: key(d), revenue: day.reduce((s, o) => s + o.total, 0), orders: day.length }
  })
  const today = series[29]
  const revenue = series.reduce((s, d) => s + d.revenue, 0)
  const count = series.reduce((s, d) => s + d.orders, 0)
  const byStatus: Stats['byStatus'] = {}
  demo.orders.forEach((o) => (byStatus[o.status] = (byStatus[o.status] ?? 0) + 1))
  const units = new Map<string, { units: number; revenue: number }>()
  const since = series[0].date
  paid.filter((o) => key(new Date(o.payment.paidAt!)) >= since).forEach((o) => o.items.forEach((it) => units.set(it.name, { units: (units.get(it.name)?.units ?? 0) + it.qty, revenue: (units.get(it.name)?.revenue ?? 0) + it.qty * it.unitPrice })))
  return {
    today: { revenue: today.revenue, orders: today.orders },
    last30: { revenue, orders: count, aov: count ? Math.round(revenue / count) : 0 },
    series,
    byStatus,
    topProducts: [...units.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.units - a.units).slice(0, 5),
    lowStock: demo.products
      .filter((p) => (p as Product & { active?: boolean }).active !== false)
      .flatMap((p) => p.sizes.filter((s) => s.stock <= 3).map((s) => ({ slug: p.slug, name: p.name, size: s.label, stock: s.stock })))
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 8),
    subscribers: demo.subscribers,
    pendingPosts: demo.posts.filter((p) => p.status === 'pending').length,
  }
}

const STATUS_NOTE: Partial<Record<OrderStatus, string>> = {
  packed: 'Packed and ready',
  dispatched: 'Handed to the courier',
  out_for_delivery: 'With your rider',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

/* ── Endpoints ─────────────────────────────────────── */
export type ProductInput = Omit<Product, '_id'> & { active?: boolean }
export type CampaignInput = Omit<CampaignSlide, '_id'> & { active?: boolean }

/** Which status changes email the customer: mirrors backend/src/emails/templates.ts statusEmail(). */
export function emailsFor(status: OrderStatus, method: string) {
  if (status === 'packed') return method === 'pickup'
  if (status === 'dispatched' || status === 'out_for_delivery') return method !== 'pickup'
  return status === 'delivered' || status === 'cancelled'
}

/** Store-wide switches (Admin → Settings). Mirrors backend/src/services/settings.ts. */
/** A staff login (Admin → Staff). Mirrors toStaff() in backend/src/routes/admin.ts. */
export interface StaffMember {
  id: string
  name: string
  email: string
  role: 'admin' | 'support'
  active: boolean
  lastLoginAt: string | null
  createdAt: string | null
}
const demoStaff: StaffMember[] = [
  { id: 'admin', name: 'Ifeoma', email: 'admin@dera.ng', role: 'admin', active: true, lastLoginAt: new Date().toISOString(), createdAt: '2026-01-10T09:00:00Z' },
  { id: 'support', name: 'Tobi', email: 'tobi@dera.ng', role: 'support', active: true, lastLoginAt: new Date(Date.now() - 3 * 3600e3).toISOString(), createdAt: '2026-03-02T09:00:00Z' },
  { id: 's3', name: 'Halima', email: 'halima@dera.ng', role: 'support', active: false, lastLoginAt: '2026-10-21T15:20:00Z', createdAt: '2026-05-18T09:00:00Z' },
]
const demoGuardAdmins = (id: string) => {
  if (!demoStaff.some((x) => x.id !== id && x.role === 'admin' && x.active)) throw new ApiError(400, 'This is the only active admin. Make someone else an admin first.')
}

export interface StoreSettings {
  announcement: { enabled: boolean; text: string }
  freeDelivery: { enabled: boolean; over: number }
  /** Store-wide sale. `sections` empty = every product. `endsAt` ISO time or null for no end. */
  sale: { enabled: boolean; name: string; percent: number; sections: string[]; endsAt: string | null }
}
// Demo mode remembers the last text and amount even while switched off.
let demoSettingsText = 'Free Lagos delivery over ₦100,000. Shipping worldwide.'
let demoSettingsOver = 100000
let demoSale: StoreSettings['sale'] = { enabled: false, name: 'Sale', percent: 20, sections: [], endsAt: null }

export const adminApi = {
  /** Admins get the full profit report; support staff get the sales side only (scope: 'sales'). */
  report: async (q: { from: string; to: string; group: Group }): Promise<Report | SalesReport> => {
    if (DEMO) {
      await wait(250)
      const r = demoReport(q.from, q.to, q.group)
      return isSupport() ? toSalesReport(r) : r
    }
    return http(`/reports?${new URLSearchParams(q)}`)
  },

  expenses: async (q: { from: string; to: string }): Promise<Expense[]> => {
    if (DEMO) {
      await wait()
      return demo.expenses.filter((e) => lagosDay(e.date) >= q.from && lagosDay(e.date) <= q.to)
    }
    return (await http<{ expenses: Expense[] }>(`/expenses?${new URLSearchParams(q)}`)).expenses
  },

  saveExpense: async (id: string | null, body: { date: string; category: ExpenseCategory; amount: number; note?: string }) => {
    if (DEMO) {
      await wait(300)
      const doc = { ...body, date: `${body.date}T12:00:00+01:00` }
      if (id) Object.assign(demo.expenses.find((e) => e._id === id)!, doc)
      else demo.expenses.unshift({ ...doc, _id: `e${Date.now()}` })
      demo.expenses.sort((a, b) => b.date.localeCompare(a.date))
      return
    }
    await http(id ? `/expenses/${id}` : '/expenses', send(id ? 'PATCH' : 'POST', body))
  },

  deleteExpense: async (id: string) => {
    if (DEMO) {
      await wait(200)
      demo.expenses.splice(demo.expenses.findIndex((e) => e._id === id), 1)
      return
    }
    await http(`/expenses/${id}`, send('DELETE'))
  },

  stats: async (): Promise<Stats> => (DEMO ? (await wait(), demoStats()) : http('/stats')),

  orders: async (q: { status?: string; q?: string; page?: number }): Promise<{ orders: AdminOrder[]; total: number; pages: number }> => {
    if (DEMO) {
      await wait()
      const s = q.q?.toLowerCase() ?? ''
      const list = demo.orders.filter((o) => (!q.status || o.status === q.status) && (!s || `${o.orderNo} ${o.customer.name} ${o.customer.email} ${o.customer.phone}`.toLowerCase().includes(s)))
      const page = q.page ?? 1
      return { orders: list.slice((page - 1) * 25, page * 25).map((o) => noOrderCost(structuredClone(o))), total: list.length, pages: Math.ceil(list.length / 25) }
    }
    const p = new URLSearchParams()
    if (q.status) p.set('status', q.status)
    if (q.q) p.set('q', q.q)
    if (q.page) p.set('page', String(q.page))
    return http(`/orders?${p}`)
  },

  order: async (id: string): Promise<AdminOrder> => {
    if (DEMO) {
      await wait(120)
      const o = demo.orders.find((x) => x._id === id || x.orderNo === id)
      if (!o) throw new ApiError(404, 'Order not found')
      return noOrderCost(structuredClone(o))
    }
    return (await http<{ order: AdminOrder }>(`/orders/${id}`)).order
  },

  setStatus: async (id: string, body: { status: OrderStatus; rider?: string; trackingUrl?: string; note?: string; courierCost?: number }): Promise<AdminOrder> => {
    if (DEMO) {
      await wait(350)
      const o = demo.orders.find((x) => x._id === id)!
      o.status = body.status
      if (body.rider) o.shipping.rider = body.rider
      if (body.trackingUrl) o.shipping.trackingUrl = body.trackingUrl
      if (body.courierCost != null) o.shipping.cost = body.courierCost
      o.events.push({ status: body.status, note: body.note ?? STATUS_NOTE[body.status], at: new Date().toISOString() })
      if (emailsFor(body.status, o.shipping.method)) (o.emails ??= []).push({ type: body.status, to: o.customer.email, ok: true, at: new Date().toISOString() })
      return structuredClone(o)
    }
    return (await http<{ order: AdminOrder }>(`/orders/${id}/status`, send('PATCH', body))).order
  },

  settings: async (): Promise<StoreSettings> => {
    if (DEMO) {
      await wait(150)
      return {
        announcement: { enabled: !!demoMeta.announcement, text: demoMeta.announcement ?? demoSettingsText },
        freeDelivery: { enabled: demoMeta.freeLagosDeliveryOver != null, over: demoMeta.freeLagosDeliveryOver ?? demoSettingsOver },
        sale: structuredClone(demoSale),
      }
    }
    return (await http<{ settings: StoreSettings }>('/settings')).settings
  },

  saveSettings: async (s: StoreSettings): Promise<StoreSettings> => {
    if (DEMO) {
      await wait(250)
      if (s.announcement.enabled && !s.announcement.text.trim()) throw new ApiError(400, 'Write a message, or switch the announcement off.')
      if (s.sale.enabled && (s.sale.percent < 1 || s.sale.percent > 90)) throw new ApiError(400, 'Pick a discount between 1% and 90%.')
      if (s.sale.enabled && !s.sale.name.trim()) throw new ApiError(400, 'Give the sale a name, like "Black Friday".')
      if (s.sale.enabled && s.sale.endsAt && new Date(s.sale.endsAt) <= new Date()) throw new ApiError(400, 'The end time has already passed. Pick a later time or clear it.')
      demoSettingsText = s.announcement.text
      demoSale = structuredClone(s.sale)
      demoMeta.sale = s.sale.enabled ? { name: s.sale.name.trim(), percent: s.sale.percent, sections: s.sale.sections, endsAt: s.sale.endsAt } : null
      demoSettingsOver = s.freeDelivery.over
      demoMeta.announcement = s.announcement.enabled ? s.announcement.text.trim() : null
      demoMeta.freeLagosDeliveryOver = s.freeDelivery.enabled ? s.freeDelivery.over : null
      return s
    }
    return (await http<{ settings: StoreSettings }>('/settings', send('PUT', s))).settings
  },

  /** Save sections and types. The API refuses to drop one that products still use. */
  saveTaxonomy: async (t: Taxonomy): Promise<Taxonomy> => {
    const body: Taxonomy = { sections: t.sections, types: t.types }
    if (DEMO) {
      await wait(250)
      for (const p of demo.products) {
        if (!body.sections.some((s) => s.slug === p.category)) throw new ApiError(409, `Products are still in the "${p.category}" section. Move them to another section first.`)
        const ty = body.types.find((x) => x.slug === p.type)
        if (!ty) throw new ApiError(409, `Products still use the "${p.type}" type. Change their type first.`)
        if (ty.section !== p.category) throw new ApiError(409, `Products in "${p.category}" use the "${ty.label}" type, so it can't move to another section. Change those products first.`)
      }
      demoTaxonomy.sections = structuredClone(body.sections)
      demoTaxonomy.types = structuredClone(body.types)
      return structuredClone(body)
    }
    return (await http<{ taxonomy: Taxonomy }>('/taxonomy', send('PUT', body))).taxonomy
  },

  products: async (): Promise<(Product & { active?: boolean })[]> => (DEMO ? (await wait(), structuredClone(demo.products).map(noCost)) : (await http<{ products: Product[] }>('/products')).products),

  saveProduct: async (id: string | null, body: ProductInput): Promise<Product> => {
    if (DEMO) {
      await wait(400)
      if (isSupport()) body = { ...body, costPrice: undefined } // only admins set cost prices
      if (id) {
        const i = demo.products.findIndex((p) => p._id === id)
        demo.products[i] = { ...demo.products[i], ...body, costPrice: body.costPrice ?? demo.products[i].costPrice }
        return demo.products[i]
      }
      if (demo.products.some((p) => p.slug === body.slug)) throw new ApiError(409, 'A product with this URL name already exists.')
      const p = { ...body, _id: `p${Date.now()}` } as Product
      demo.products.unshift(p)
      return p
    }
    return (await http<{ product: Product }>(id ? `/products/${id}` : '/products', send(id ? 'PATCH' : 'POST', body))).product
  },

  archiveProduct: async (id: string) => {
    if (DEMO) {
      await wait(300)
      const p = demo.products.find((x) => x._id === id) as Product & { active?: boolean }
      p.active = false
      return
    }
    await http(`/products/${id}`, send('DELETE'))
  },

  /** Uploads a photo or video to Cloudinary (signed by the API) and returns its URL. */
  upload: (file: File, purpose: UploadPurpose = 'products', onProgress?: (pct: number) => void) => uploadToCloudinary(file, purpose, onProgress),

  campaigns: async (): Promise<(CampaignSlide & { active?: boolean })[]> => (DEMO ? (await wait(), structuredClone(demo.campaigns)) : (await http<{ slides: CampaignSlide[] }>('/campaigns')).slides),

  saveCampaign: async (id: string | null, body: Partial<CampaignInput>) => {
    if (DEMO) {
      await wait(300)
      if (id) Object.assign(demo.campaigns.find((c) => c._id === id)!, body)
      else demo.campaigns.push({ ...(body as CampaignSlide), _id: `c${Date.now()}` })
      return
    }
    await http(id ? `/campaigns/${id}` : '/campaigns', send(id ? 'PATCH' : 'POST', body))
  },

  reorderCampaigns: async (ids: string[]) => {
    if (DEMO) {
      await wait(150)
      demo.campaigns.sort((a, b) => ids.indexOf(a._id) - ids.indexOf(b._id))
      return
    }
    await http('/campaigns/reorder', send('POST', { ids }))
  },

  deleteCampaign: async (id: string) => {
    if (DEMO) {
      await wait(200)
      demo.campaigns.splice(demo.campaigns.findIndex((c) => c._id === id), 1)
      return
    }
    await http(`/campaigns/${id}`, send('DELETE'))
  },

  drops: async (): Promise<AdminDrop[]> => (DEMO ? (await wait(), structuredClone(demo.drops)) : (await http<{ drops: AdminDrop[] }>('/drops')).drops),

  saveDrop: async (id: string | null, body: Omit<AdminDrop, '_id' | 'reminders'>) => {
    if (DEMO) {
      await wait(300)
      if (id) Object.assign(demo.drops.find((d) => d._id === id)!, body)
      else demo.drops.unshift({ ...body, _id: `d${Date.now()}`, reminders: { email: 0 } })
      return
    }
    await http(id ? `/drops/${id}` : '/drops', send(id ? 'PATCH' : 'POST', body))
  },

  sendReminders: async (id: string): Promise<{ sent: number }> => {
    if (DEMO) {
      await wait(800)
      const d = demo.drops.find((x) => x._id === id)!
      const sent = d.reminders.email
      d.reminders = { email: 0 }
      return { sent }
    }
    return http(`/drops/${id}/send-reminders`, send('POST'))
  },

  posts: async (status: AdminPost['status']): Promise<AdminPost[]> => (DEMO ? (await wait(), structuredClone(demo.posts.filter((p) => p.status === status))) : (await http<{ posts: AdminPost[] }>(`/community?status=${status}`)).posts),

  moderate: async (id: string, body: { status?: 'approved' | 'rejected'; featured?: boolean }) => {
    if (DEMO) {
      await wait(250)
      Object.assign(demo.posts.find((p) => p._id === id)!, body)
      return
    }
    await http(`/community/${id}`, send('PATCH', body))
  },

  staff: async (): Promise<StaffMember[]> => (DEMO ? (await wait(), structuredClone(demoStaff)) : (await http<{ staff: StaffMember[] }>('/staff')).staff),

  addStaff: async (body: { name: string; email: string; password: string; role: StaffMember['role'] }): Promise<StaffMember> => {
    if (DEMO) {
      await wait(400)
      const email = body.email.trim().toLowerCase()
      if (demoStaff.some((x) => x.email === email)) throw new ApiError(409, 'This person is already on the staff list.')
      const m: StaffMember = { id: `s${Date.now()}`, name: body.name.trim(), email, role: body.role, active: true, lastLoginAt: null, createdAt: new Date().toISOString() }
      demoStaff.push(m)
      return m
    }
    return (await http<{ staff: StaffMember }>('/staff', send('POST', body))).staff
  },

  updateStaff: async (id: string, body: { name?: string; role?: StaffMember['role']; active?: boolean; password?: string }): Promise<StaffMember> => {
    if (DEMO) {
      await wait(300)
      const m = demoStaff.find((x) => x.id === id)
      if (!m) throw new ApiError(404, 'Staff member not found')
      if (id === useStaffAuth.getState().user?.id && (body.active === false || body.role === 'support')) throw new ApiError(400, "You can't deactivate yourself or remove your own admin access.")
      if (m.role === 'admin' && (body.active === false || body.role === 'support')) demoGuardAdmins(id)
      Object.assign(m, { ...body, password: undefined })
      delete (m as { password?: string }).password
      return structuredClone(m)
    }
    return (await http<{ staff: StaffMember }>(`/staff/${id}`, send('PATCH', body))).staff
  },

  deleteStaff: async (id: string) => {
    if (DEMO) {
      await wait(300)
      const i = demoStaff.findIndex((x) => x.id === id)
      if (id === useStaffAuth.getState().user?.id) throw new ApiError(400, "You can't delete your own account.")
      if (demoStaff[i]?.role === 'admin') demoGuardAdmins(id)
      demoStaff.splice(i, 1)
      return
    }
    await http(`/staff/${id}`, send('DELETE'))
  },

  customers: async (q: string): Promise<Customer[]> => {
    if (DEMO) {
      await wait()
      const map = new Map<string, Customer>()
      demo.orders
        .filter((o) => o.status !== 'cancelled')
        .forEach((o) => {
          const c = map.get(o.customer.email) ?? { email: o.customer.email, name: o.customer.name, phone: o.customer.phone, country: o.shipping.country, orders: 0, spent: 0, lastOrderAt: o.createdAt, hasAccount: o.customer.name.length % 2 === 0 }
          c.orders++
          c.spent += o.total
          if (o.createdAt > c.lastOrderAt) c.lastOrderAt = o.createdAt
          map.set(o.customer.email, c)
        })
      return [...map.values()].filter((c) => !q || `${c.name} ${c.email}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.spent - a.spent)
    }
    return (await http<{ customers: Customer[] }>(`/customers?q=${encodeURIComponent(q)}`)).customers
  },

  subscribersCsvUrl: () => (DEMO ? null : `${API_URL}/api/admin/subscribers.csv`),

  conversations: async (): Promise<Conversation[]> => {
    if (DEMO) {
      await wait()
      const ids = [...new Set(demo.chats.map((c) => c.conversationId))]
      return ids
        .map((id) => {
          const msgs = demo.chats.filter((c) => c.conversationId === id)
          const last = msgs[msgs.length - 1]
          return { conversationId: id, lastText: last.text, lastFrom: last.from, lastAt: last.createdAt, count: msgs.length }
        })
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
    }
    return (await http<{ conversations: Conversation[] }>('/chat')).conversations
  },

  messages: async (id: string): Promise<ChatMsg[]> => (DEMO ? (await wait(100), demo.chats.filter((c) => c.conversationId === id)) : (await http<{ messages: ChatMsg[] }>(`/chat/${id}`)).messages),

  reply: async (id: string, text: string, agentName: string): Promise<ChatMsg> => {
    if (DEMO) {
      await wait(200)
      const m: ChatMsg = { _id: `m${Date.now()}`, conversationId: id, from: 'agent', agentName, text, createdAt: new Date().toISOString() }
      demo.chats.push(m)
      return m
    }
    return (await http<{ message: ChatMsg }>(`/chat/${id}`, send('POST', { text }))).message
  },
}
