import catalog from '../mock/catalog.json'
import { DEFAULT_TAXONOMY } from './taxonomy-defaults'
import type { CampaignSlide, CheckoutInput, CommunityPost, Drop, Meta, Product, PublicOrder, Taxonomy, User } from './types'
import { useAuth } from './stores'
import { salePrice } from './sale'

/**
 * API client. Talks to the Dera backend at VITE_API_URL.
 * When VITE_API_URL is not set (or VITE_DEMO=true), it serves the bundled demo catalogue
 * so the storefront can be previewed without a server.
 */
export const API_URL = import.meta.env.VITE_API_URL as string | undefined
export const DEMO = !API_URL || import.meta.env.VITE_DEMO === 'true'

export class ApiError extends Error {
  status: number
  details?: Record<string, string[]>
  constructor(status: number, message: string, details?: Record<string, string[]>) {
    super(message)
    this.status = status
    this.details = details
  }
}

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const token = useAuth.getState().token
  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init?.headers },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'Request failed', body.details)
  return body as T
}

/* ── Demo data ──────────────────────────────────────── */
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms))
const demoProducts: Product[] = catalog.products.map((p, i) => ({ ...p, _id: `p${i + 1}` }) as Product)
/** Shared with the admin demo so slide edits show on the homepage preview. */
export const demoSlides: (CampaignSlide & { active?: boolean })[] = catalog.campaigns.map((c, i) => ({ ...c, _id: `c${i + 1}`, active: true }) as CampaignSlide)
/** Demo sections and types. The admin demo edits this same object, so new sections show in the store preview. */
export const demoTaxonomy: Taxonomy = structuredClone(DEFAULT_TAXONOMY)
const demoColours = () => {
  const seen = new Map<string, string>()
  demoProducts.forEach((p) => p.colours.forEach((c) => seen.has(c.name) || seen.set(c.name, c.hex)))
  return [...seen].map(([name, hex]) => ({ name, hex }))
}

/** Demo store settings. Admin → Settings edits this object in demo mode. */
export const demoMeta: Meta = {
  currencies: { NGN: 1, USD: 1550, GBP: 1960, CAD: 1130, EUR: 1680 },
  fx: { source: 'fixed', updatedAt: null },
  shipping: {
    lagos: { label: 'Lagos, 1 to 2 days', fee: 3500 },
    nigeria: { label: 'Rest of Nigeria, 2 to 5 days', fee: 6000 },
    pickup: { label: 'Pick up in Lagos', fee: 0 },
    international: { label: 'International, 5 to 10 days (DHL)', fee: 45000 },
  },
  freeLagosDeliveryOver: 100000,
  announcement: 'Free Lagos delivery over ₦100,000. Shipping worldwide.',
  sale: null,
  whatsappNumber: '2348000000000',
}
function nextFriday() {
  const d = new Date()
  d.setUTCHours(18, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7 || 7))
  return d.toISOString()
}
const demoOrders = new Map<string, PublicOrder>()

export interface ProductQuery {
  category?: string
  type?: string[]
  size?: string[]
  colour?: string[]
  min?: number
  max?: number
  q?: string
  featured?: boolean
  sort?: 'new' | 'price-asc' | 'price-desc'
}

function filterDemo(q: ProductQuery) {
  let list = demoProducts.filter((p) => {
    if (q.category && p.category !== q.category) return false
    if (q.type?.length && !q.type.includes(p.type)) return false
    if (q.size?.length && !p.sizes.some((s) => q.size!.includes(s.label) && s.stock > 0)) return false
    if (q.colour?.length && !p.colours.some((c) => q.colour!.includes(c.name))) return false
    if (q.min && p.price < q.min) return false
    if (q.max && p.price > q.max) return false
    if (q.featured && !p.featured) return false
    if (q.q && !`${p.name} ${p.description} ${p.type}`.toLowerCase().includes(q.q.toLowerCase())) return false
    return true
  })
  if (q.sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price)
  if (q.sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price)
  return list
}

const qs = (q: ProductQuery) => {
  const p = new URLSearchParams()
  Object.entries(q).forEach(([k, v]) => {
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) return
    p.set(k, Array.isArray(v) ? v.join(',') : String(v))
  })
  return p.toString()
}

/* ── Endpoints ──────────────────────────────────────── */
export const api = {
  meta: async (): Promise<Meta> => (DEMO ? structuredClone(demoMeta) : http('/meta')),
  taxonomy: async (): Promise<Taxonomy> => (DEMO ? (await wait(80), { ...structuredClone(demoTaxonomy), colours: demoColours() }) : http('/taxonomy')),

  heroSlides: async (): Promise<CampaignSlide[]> => (DEMO ? (await wait(150), demoSlides.filter((s) => s.active !== false).map((s) => ({ ...s }))) : (await http<{ slides: CampaignSlide[] }>('/campaigns/hero')).slides),

  products: async (q: ProductQuery = {}): Promise<{ items: Product[]; total: number }> => {
    if (DEMO) {
      await wait()
      const items = filterDemo(q)
      return { items, total: items.length }
    }
    return http(`/products?${qs(q)}`)
  },

  product: async (slug: string): Promise<{ product: Product; related: Product[] }> => {
    if (DEMO) {
      await wait()
      const product = demoProducts.find((p) => p.slug === slug)
      if (!product) throw new ApiError(404, 'Product not found')
      const related = demoProducts.filter((p) => p.slug !== slug && (p.type === product.type || p.category === product.category)).slice(0, 4)
      return { product, related }
    }
    return http(`/products/${slug}`)
  },

  nextDrop: async (): Promise<Drop | null> => {
    if (DEMO) {
      await wait()
      const d = catalog.drop
      return { _id: 'd1', name: d.name, description: d.description, pieces: d.pieces, opensAt: nextFriday(), products: demoProducts.filter((p) => d.productSlugs.includes(p.slug)) }
    }
    return (await http<{ drop: Drop | null }>('/drops/next')).drop
  },

  remindDrop: async (id: string, email: string) => (DEMO ? wait(500) : http(`/drops/${id}/remind`, { method: 'POST', body: JSON.stringify({ contact: email }) })),

  subscribe: async (email: string, source = 'footer') => (DEMO ? wait(400) : http('/subscribe', { method: 'POST', body: JSON.stringify({ email, source }) })),

  community: async (): Promise<CommunityPost[]> => {
    if (DEMO) {
      await wait()
      return catalog.posts.map((p, i) => ({
        _id: `post${i}`,
        handle: p.handle,
        place: p.place,
        caption: p.caption,
        imageUrl: '',
        products: demoProducts.filter((x) => x.slug === p.product).map((x) => ({ name: x.name, slug: x.slug })),
        likeCount: 12 + i * 7,
        liked: false,
        art: p.art as CommunityPost['art'],
      }))
    }
    return (await http<{ posts: CommunityPost[] }>('/community')).posts
  },

  likePost: async (id: string): Promise<{ liked: boolean }> => (DEMO ? { liked: true } : http(`/community/${id}/like`, { method: 'POST' })),

  /** Creates the order server-side and returns a Paystack access code. */
  checkout: async (input: CheckoutInput): Promise<{ orderNo: string; reference: string; accessCode: string; total: number }> => {
    if (DEMO) {
      await wait(900)
      const sale = demoMeta.sale && (!demoMeta.sale.endsAt || new Date(demoMeta.sale.endsAt) > new Date()) ? demoMeta.sale : null
      const subtotal = input.items.reduce((n, l) => {
        const p = demoProducts.find((x) => x._id === l.productId)
        return n + (p ? salePrice(p.price, p.category, sale) : 0) * l.qty
      }, 0)
      const fee = input.shipping.method === 'lagos' && demoMeta.freeLagosDeliveryOver != null && subtotal >= demoMeta.freeLagosDeliveryOver ? 0 : demoMeta.shipping[input.shipping.method].fee
      const orderNo = `DR-${24817 + Math.floor(Math.random() * 900)}`
      const phone = input.customer.phone.replace(/\D/g, '')
      demoOrders.set(orderNo, {
        orderNo,
        status: 'paid',
        statusLabel: 'Payment confirmed',
        items: input.items.map((l) => ({ name: demoProducts.find((p) => p._id === l.productId)?.name ?? '', size: l.size, colour: l.colour, qty: l.qty })),
        events: [{ status: 'paid', note: 'Paid by card', at: new Date().toISOString() }],
        shipping: { method: input.shipping.method },
        phoneMasked: `${phone.slice(0, 4)} *** ${phone.slice(-4)}`,
        total: subtotal + fee,
        createdAt: new Date().toISOString(),
      })
      return { orderNo, reference: `${orderNo}-demo`, accessCode: 'demo', total: subtotal + fee }
    }
    return http('/checkout', { method: 'POST', body: JSON.stringify(input) })
  },

  verifyPayment: async (reference: string): Promise<{ status: string; order: PublicOrder }> => {
    if (DEMO) {
      await wait(600)
      const order = demoOrders.get(reference.replace(/-demo$/, ''))
      if (!order) throw new ApiError(404, 'We could not find this order.')
      return { status: 'success', order }
    }
    return http(`/checkout/verify/${encodeURIComponent(reference)}`)
  },

  track: async (orderNo: string, phoneLast4: string): Promise<PublicOrder> => {
    if (DEMO) {
      await wait(500)
      const found = demoOrders.get(orderNo.toUpperCase())
      if (found) return found
      if (orderNo.toUpperCase() !== 'DR-24816') throw new ApiError(404, 'We could not find that order. Check the number in your confirmation message.')
      const t = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()
      return {
        orderNo: 'DR-24816',
        status: 'paid',
        statusLabel: 'Payment confirmed',
        items: [
          { name: 'Third Mainland hoodie', size: 'L', colour: 'Espresso', qty: 1 },
          { name: 'Lekki cargo pant', size: '32', colour: 'Olive', qty: 1 },
        ],
        events: [{ status: 'paid', note: 'Paid by bank transfer', at: t(5) }],
        shipping: { method: 'lagos' },
        phoneMasked: '0803 *** 4471',
        total: 125500,
        createdAt: t(5),
      }
    }
    return (await http<{ order: PublicOrder }>(`/orders/track/${orderNo}?phone=${phoneLast4}`)).order
  },

  myOrders: async (): Promise<PublicOrder[]> => (DEMO ? [...demoOrders.values()] : (await http<{ orders: PublicOrder[] }>('/orders/mine')).orders),

  /** `as` says which door: the store (customers only) or /admin (staff only). Staff and customer logins don't mix. */
  login: async (email: string, password: string, as: 'customer' | 'staff' = 'customer'): Promise<{ token: string; user: User }> => {
    if (DEMO) {
      await wait(500)
      if (password.length < 8) throw new ApiError(401, 'That email and password do not match.')
      if (as === 'customer' && /@dera\.ng$/i.test(email)) throw new ApiError(403, 'This is a staff login. Sign in to the dashboard at /admin instead.')
      return { token: 'demo', user: { id: 'u1', name: email.split('@')[0], email, role: 'customer' } }
    }
    return http('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, as }) })
  },

  register: async (input: { name: string; email: string; phone?: string; password: string; marketing?: boolean }): Promise<{ token: string; user: User }> => {
    if (DEMO) {
      await wait(500)
      return { token: 'demo', user: { id: 'u1', name: input.name, email: input.email, phone: input.phone, role: 'customer' } }
    }
    return http('/auth/register', { method: 'POST', body: JSON.stringify(input) })
  },
}

export const demoProductList = demoProducts
