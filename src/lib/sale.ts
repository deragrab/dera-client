import type { Meta, Product } from './types'

export type Sale = NonNullable<Meta['sale']>

/**
 * The sale price of one item. KEEP IN SYNC with salePrice() in backend/src/services/settings.ts:
 * the server re-prices every order, so the two must round the same way (nearest ₦100).
 */
export function salePrice(price: number, category: string | undefined, sale: Sale | null | undefined) {
  if (!sale || (sale.sections.length > 0 && (!category || !sale.sections.includes(category)))) return price
  return Math.max(0, Math.round((price * (100 - sale.percent)) / 100 / 100) * 100)
}

export interface PriceInfo {
  /** What the customer pays. */
  price: number
  /** The struck-through price, when there is one. */
  was: number | null
  /** Percent off, rounded, when there is a struck price. */
  off: number | null
}

export function priceInfo(p: Pick<Product, 'price' | 'category' | 'compareAtPrice'>, sale: Sale | null): PriceInfo {
  const price = salePrice(p.price, p.category, sale)
  const was = price < p.price ? p.price : p.compareAtPrice && p.compareAtPrice > price ? p.compareAtPrice : null
  return { price, was, off: was ? Math.round((1 - price / was) * 100) : null }
}
