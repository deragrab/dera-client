import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSale } from '../lib/hooks'
import { salePrice } from '../lib/sale'
import { cartListTotal, cartSubtotal, lineKey, useCart, useMoney, type CartLine } from '../lib/stores'
import { PriceTag } from './PriceTag'
import { ProductImage } from './art'
import type { Product } from '../lib/types'

/** Build a minimal Product so cart lines can reuse ProductImage. */
export const lineAsProduct = (l: CartLine): Product =>
  ({ _id: l.productId, slug: l.slug, name: l.name, type: l.type, art: l.art, colours: [{ name: l.colour, hex: l.colourHex, images: l.image ? [l.image] : [] }] }) as Product

export function CartLineRow({ line: l }: { line: CartLine }) {
  const setQty = useCart((s) => s.setQty)
  const sale = useSale()
  const unit = salePrice(l.price, l.category, sale)
  const k = lineKey(l)
  return (
    <div className="flex gap-4 py-5">
      <Link to={`/product/${l.slug}`} className="size-24 shrink-0 overflow-hidden rounded-xl">
        <ProductImage product={lineAsProduct(l)} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-between gap-3">
          <Link to={`/product/${l.slug}`} className="font-semibold">{l.name}</Link>
          <PriceTag info={{ price: unit * l.qty, was: unit < l.price ? l.price * l.qty : null, off: null }} chip={false} className="shrink-0 flex-col items-end text-right" />
        </div>
        <p className="text-[14px] text-ink/60">
          {l.colour}, size {l.size}
        </p>
        <div className="mt-auto flex items-center gap-1 pt-2">
          <button onClick={() => setQty(k, l.qty - 1)} className="grid size-8 place-items-center rounded-full border border-ink/15" aria-label="Remove one">
            <Minus className="size-3.5" />
          </button>
          <span className="tabular w-8 text-center text-[15px]">{l.qty}</span>
          <button onClick={() => setQty(k, l.qty + 1)} className="grid size-8 place-items-center rounded-full border border-ink/15" aria-label="Add one">
            <Plus className="size-3.5" />
          </button>
          <button onClick={() => setQty(k, 0)} className="ml-auto text-[14px] text-ink/55 underline underline-offset-4">Remove</button>
        </div>
      </div>
    </div>
  )
}

export function CartDrawer() {
  const { lines, open, setOpen } = useCart()
  const money = useMoney()
  const navigate = useNavigate()
  const sale = useSale()
  const subtotal = cartSubtotal(lines, sale)
  const saved = cartListTotal(lines) - subtotal

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  const go = (to: string) => {
    setOpen(false)
    navigate(to)
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-espresso-deep/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside role="dialog" aria-modal="true" aria-label="Your bag" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-cream">
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-5">
              <h2 className="font-condensed text-[28px] font-extrabold leading-none">Your bag</h2>
              <button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-ink/5" aria-label="Close bag">
                <X className="size-5" />
              </button>
            </div>
            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <p className="text-[18px] font-semibold">Your bag is empty</p>
                <p className="mt-2 text-ink/60">Start with the newest pieces.</p>
                <button onClick={() => go('/shop')} className="mt-6 rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Shop new in</button>
              </div>
            ) : (
              <>
                <div className="flex-1 divide-y divide-ink/10 overflow-y-auto px-6">
                  {lines.map((l) => (
                    <CartLineRow key={lineKey(l)} line={l} />
                  ))}
                </div>
                <div className="border-t border-ink/10 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
                  <div className="flex justify-between text-[17px] font-semibold">
                    <span>Subtotal</span>
                    <span className="tabular">{money(subtotal)}</span>
                  </div>
                  {saved > 0 && <p className="mt-1 flex justify-between text-[14px] font-semibold text-sale"><span>{sale?.name ?? 'Sale'} saving</span><span className="tabular">−{money(saved)}</span></p>}
                  <p className="mt-1 text-[14px] text-ink/60">Delivery is calculated at checkout.</p>
                  <button onClick={() => go('/checkout')} className="mt-5 w-full rounded-full bg-espresso py-4 text-[16px] font-semibold text-cream transition-transform active:scale-[0.98]">Checkout</button>
                  <button onClick={() => go('/cart')} className="mt-2 w-full py-3 text-[15px] font-medium underline underline-offset-4">View bag</button>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

export function AddedToast() {
  const { lastAdded, setOpen } = useCart()
  const [shown, set] = [lastAdded, (v: null) => useCart.setState({ lastAdded: v })]
  useEffect(() => {
    if (!shown) return
    const t = window.setTimeout(() => set(null), 2800)
    return () => window.clearTimeout(t)
  }, [shown]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-8" aria-live="polite">
      <AnimatePresence>
        {shown && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="pointer-events-auto flex items-center gap-4 rounded-full bg-ink py-2.5 pl-5 pr-2.5 text-[14px] text-cream shadow-2xl">
            <span>
              Added: <span className="font-semibold">{shown}</span>
            </span>
            <button
              onClick={() => {
                set(null)
                setOpen(true)
              }}
              className="rounded-full bg-cream px-4 py-1.5 font-semibold text-ink"
            >
              View bag
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
