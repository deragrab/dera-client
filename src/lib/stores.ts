import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { salePrice, type Sale } from './sale'
import type { Currency, Product, User } from './types'

/** localStorage can throw (private mode, sandboxed previews); fall back to memory. */
const safeStorage = createJSONStorage(() => {
  try {
    localStorage.setItem('__t', '1')
    localStorage.removeItem('__t')
    return localStorage
  } catch {
    const m = new Map<string, string>()
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
  }
})

/* ── Cart ─────────────────────────────────────────── */
export interface CartLine {
  productId: string
  slug: string
  name: string
  /** The normal (list) price. The sale price is worked out live from it, so a sale that starts or ends updates the bag. */
  price: number
  /** Section slug, so a sale limited to some sections knows whether this line counts. */
  category?: string
  colour: string
  colourHex: string
  size: string
  qty: number
  art?: Product['art']
  type: Product['type']
  image?: string
}

interface CartState {
  lines: CartLine[]
  open: boolean
  lastAdded: string | null
  add: (line: Omit<CartLine, 'qty'>, qty?: number) => void
  setQty: (key: string, qty: number) => void
  clear: () => void
  setOpen: (v: boolean) => void
}

export const lineKey = (l: Pick<CartLine, 'productId' | 'colour' | 'size'>) => `${l.productId}|${l.colour}|${l.size}`

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      lastAdded: null,
      add: (line, qty = 1) =>
        set((s) => {
          const k = lineKey(line)
          const hit = s.lines.find((l) => lineKey(l) === k)
          const lines = hit ? s.lines.map((l) => (l === hit ? { ...l, qty: Math.min(10, l.qty + qty) } : l)) : [...s.lines, { ...line, qty }]
          return { lines, lastAdded: `${line.name}, ${line.colour}, size ${line.size}` }
        }),
      setQty: (key, qty) => set((s) => ({ lines: qty <= 0 ? s.lines.filter((l) => lineKey(l) !== key) : s.lines.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(10, qty) } : l)) })),
      clear: () => set({ lines: [] }),
      setOpen: (open) => set({ open }),
    }),
    { name: 'dera-cart', storage: safeStorage, partialize: (s) => ({ lines: s.lines }) },
  ),
)

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0)
export const cartSubtotal = (lines: CartLine[], sale?: Sale | null) => lines.reduce((n, l) => n + l.qty * salePrice(l.price, l.category, sale), 0)
/** What the bag would cost without the sale. */
export const cartListTotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty * l.price, 0)

/* ── Currency ─────────────────────────────────────── */
interface CurrencyState {
  currency: Currency
  rates: Record<Currency, number>
  fx: { source: 'live' | 'fixed'; updatedAt: string | null }
  setCurrency: (c: Currency) => void
  setRates: (r: Record<Currency, number>, fx?: CurrencyState['fx']) => void
}

export const useCurrency = create<CurrencyState>()(
  persist(
    (set) => ({
      currency: 'NGN',
      rates: { NGN: 1, USD: 1550, GBP: 1960, CAD: 1130, EUR: 1680 },
      setCurrency: (currency) => set({ currency }),
      fx: { source: 'fixed', updatedAt: null },
      setRates: (rates, fx) => set(fx ? { rates, fx } : { rates }),
    }),
    { name: 'dera-currency', storage: safeStorage, partialize: (s) => ({ currency: s.currency }) },
  ),
)

const fmtCache = new Map<string, Intl.NumberFormat>()
export function formatMoney(naira: number, currency: Currency, rates: Record<Currency, number>) {
  const value = currency === 'NGN' ? naira : naira / rates[currency]
  const key = currency
  if (!fmtCache.has(key))
    fmtCache.set(key, new Intl.NumberFormat(currency === 'NGN' ? 'en-NG' : 'en-GB', { style: 'currency', currency, maximumFractionDigits: currency === 'NGN' ? 0 : 2, minimumFractionDigits: 0 }))
  return fmtCache.get(key)!.format(value)
}

/** Hook: price formatter in the shopper's chosen currency. */
export function useMoney() {
  const { currency, rates } = useCurrency()
  return (naira: number) => formatMoney(naira, currency, rates)
}

export const naira = (n: number) => formatMoney(n, 'NGN', { NGN: 1 } as Record<Currency, number>)

/* ── Auth ─────────────────────────────────────────── */
interface AuthState {
  token: string | null
  user: User | null
  signIn: (token: string, user: User) => void
  signOut: () => void
}

const authStore = (name: string) =>
  create<AuthState>()(
    persist(
      (set) => ({
        token: null,
        user: null,
        signIn: (token, user) => set({ token, user }),
        signOut: () => set({ token: null, user: null }),
      }),
      { name, storage: safeStorage },
    ),
  )

/** The shopper's session: the store, account page, checkout and community. Customers only. */
export const useAuth = authStore('dera-auth')
/**
 * The staff session for /admin, kept apart from the shopper's, so opening the store from the
 * dashboard shows it the way customers see it and signing out of one doesn't sign out of the other.
 */
export const useStaffAuth = authStore('dera-staff-auth')

// Staff sessions saved before the split lived in the shopper's slot: move them across once.
{
  const { token, user } = useAuth.getState()
  if (token && user && user.role !== 'customer') {
    useStaffAuth.getState().signIn(token, user)
    useAuth.getState().signOut()
  }
}

/* ── UI ───────────────────────────────────────────── */
interface UiState {
  chatOpen: boolean
  searchOpen: boolean
  menuOpen: boolean
  /** True while the homepage hero shows a dark slide, so the header switches to light text. */
  heroDark: boolean
  set: (p: Partial<Omit<UiState, 'set'>>) => void
}
export const useUi = create<UiState>()((set) => ({ chatOpen: false, searchOpen: false, menuOpen: false, heroDark: true, set: (p) => set(p) }))
