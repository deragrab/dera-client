import { Link } from 'react-router-dom'
import { CartLineRow } from '../components/CartDrawer'
import { useMeta, useSale, useTitle } from '../lib/hooks'
import { cartListTotal, cartSubtotal, lineKey, useCart, useMoney } from '../lib/stores'

export default function Cart() {
  useTitle('Your bag')
  const lines = useCart((s) => s.lines)
  const money = useMoney()
  const meta = useMeta()
  const sale = useSale()
  const subtotal = cartSubtotal(lines, sale)
  const saved = cartListTotal(lines) - subtotal
  const freeOver = meta?.freeLagosDeliveryOver ?? null
  const toFree = freeOver == null ? null : freeOver - subtotal

  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <h1 className="font-condensed text-[clamp(44px,6vw,80px)] font-extrabold leading-none tracking-[-0.02em]">Your bag</h1>
      {lines.length === 0 ? (
        <div className="mt-10 rounded-[24px] bg-cream-dim px-6 py-16 text-center">
          <p className="text-[18px] font-semibold">Your bag is empty</p>
          <p className="mt-2 text-ink/60">Pieces you add will wait here while you keep browsing.</p>
          <Link to="/shop" className="mt-6 inline-block rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Shop new in</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {lines.map((l) => (
              <CartLineRow key={lineKey(l)} line={l} />
            ))}
          </div>
          <aside className="h-fit rounded-[24px] bg-cream-dim p-6 lg:sticky lg:top-24">
            <div className="flex justify-between text-[17px] font-semibold">
              <span>Subtotal</span>
              <span className="tabular">{money(subtotal)}</span>
            </div>
            {saved > 0 && <p className="mt-1 flex justify-between text-[14px] font-semibold text-sale"><span>{sale?.name ?? 'Sale'} saving</span><span className="tabular">−{money(saved)}</span></p>}
            <p className="mt-2 text-[14px] text-ink/65">{toFree == null ? 'Delivery is added at checkout.' : toFree > 0 ? `Add ${money(toFree)} more for free Lagos delivery.` : 'Your order qualifies for free Lagos delivery.'}</p>
            <Link to="/checkout" className="mt-6 block rounded-full bg-espresso py-4 text-center text-[16px] font-semibold text-cream">Checkout</Link>
            <p className="mt-4 text-center text-[13px] text-ink/55">Card, bank transfer, USSD and Apple Pay, secured by Paystack.</p>
          </aside>
        </div>
      )}
    </div>
  )
}
