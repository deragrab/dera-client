/** The drawings that stand in for a product until photos are uploaded. */
export type Garment = 'tee' | 'armless' | 'hoodie' | 'cargo' | 'jogger' | 'pants' | 'jorts'
/** A section slug (tops, bottoms, or any section added in the admin). */
export type Category = string

export interface Section {
  slug: string
  label: string
  /** The line at the top of the section's shop page. */
  blurb: string
  /** The sizes this section is usually sold in, offered first in the product form and the size filter. */
  sizes: string[]
}
export interface PieceType {
  slug: string
  label: string
  section: string
  /** Which drawing to show until there are photos. */
  shape: Garment
}
export interface Taxonomy {
  sections: Section[]
  types: PieceType[]
  /** Every colour on sale right now, for the colour filter. */
  colours?: { name: string; hex: string }[]
}
export type Currency = 'NGN' | 'USD' | 'GBP' | 'CAD' | 'EUR'

export interface Colour {
  name: string
  hex: string
  images: string[]
}

export interface Product {
  _id: string
  slug: string
  name: string
  description: string
  category: Category
  /** A type slug (tee, hoodie, or any type added in the admin). */
  type: string
  collectionName?: string
  price: number
  compareAtPrice?: number
  /** What one unit costs to make. Admin only, used for profit. */
  costPrice?: number
  colours: Colour[]
  sizes: { label: string; stock: number }[]
  fit?: string
  care?: string
  badge?: string | null
  featured?: boolean
  art?: { bg?: string; fill?: string }
}

export interface CampaignSlide {
  _id: string
  title: string
  eyebrow?: string
  subtitle?: string
  videoUrl?: string
  posterUrl?: string
  /** Width ÷ height of the uploaded video (under 1 = vertical). Recorded by the admin on upload. */
  videoAspect?: number | null
  ctaLabel: string
  ctaHref: string
  theme: 'espresso' | 'dusk' | 'cream'
}

export type ShippingMethod = 'lagos' | 'nigeria' | 'pickup' | 'international'

export interface Meta {
  /** Naira per 1 unit of each currency. */
  currencies: Record<Currency, number>
  /** Where the rates came from: live (ExchangeRate-API, updated daily) or fixed (set in the backend .env). */
  fx?: { source: 'live' | 'fixed'; updatedAt: string | null }
  shipping: Record<ShippingMethod, { label: string; fee: number }>
  /** Free Lagos delivery over this many naira, or null when free delivery is switched off (Admin → Settings). */
  freeLagosDeliveryOver: number | null
  /** The message in the top bar, or null when it's switched off. */
  announcement?: string | null
  /** The running sale (Admin → Settings), or null. Prices are cut by `percent` in the listed sections, or everywhere when `sections` is empty. */
  sale?: { name: string; percent: number; sections: string[]; endsAt: string | null } | null
  whatsappNumber: string
}

export type OrderStatus = 'pending_payment' | 'paid' | 'packed' | 'dispatched' | 'out_for_delivery' | 'delivered' | 'cancelled'

export interface PublicOrder {
  orderNo: string
  status: OrderStatus
  statusLabel: string
  items: { name: string; size: string; colour?: string; qty: number }[]
  events: { status: OrderStatus; note?: string; at: string }[]
  shipping: { method: ShippingMethod; rider?: string; trackingUrl?: string }
  phoneMasked: string
  total: number
  createdAt: string
}

export interface Drop {
  _id: string
  name: string
  description: string
  opensAt: string
  pieces: number
  products: Product[]
}

export interface CommunityPost {
  _id: string
  handle: string
  place?: string
  caption?: string
  imageUrl: string
  products: { name: string; slug: string }[]
  likeCount: number
  liked: boolean
  art?: { bg: string; fill: string; garment: Garment }
}

export interface User {
  id: string
  name: string
  email: string
  phone?: string
  role: 'customer' | 'admin' | 'support'
}

export interface CheckoutInput {
  items: { productId: string; colour?: string; size: string; qty: number }[]
  customer: { name: string; email: string; phone: string }
  shipping: { method: ShippingMethod; address?: string; city?: string; state?: string; country: string }
  displayCurrency: Currency
}
