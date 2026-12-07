import { useMutation } from '@tanstack/react-query'
import { CreditCard, Landmark, Lock, Smartphone } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ProductImage } from '../components/art'
import { lineAsProduct } from '../components/CartDrawer'
import { api, ApiError, DEMO } from '../lib/api'
import { useMeta, useSale, useTitle } from '../lib/hooks'
import { salePrice } from '../lib/sale'
import { PriceTag } from '../components/PriceTag'
import { cartListTotal, cartSubtotal, lineKey, naira, useAuth, useCart, useCurrency, useMoney } from '../lib/stores'
import type { ShippingMethod } from '../lib/types'

const COUNTRIES = [
  ['NG', 'Nigeria'],
  ['GB', 'United Kingdom'],
  ['US', 'United States'],
  ['CA', 'Canada'],
  ['IE', 'Ireland'],
  ['DE', 'Germany'],
  ['FR', 'France'],
  ['NL', 'Netherlands'],
  ['GH', 'Ghana'],
  ['ZA', 'South Africa'],
  ['AE', 'United Arab Emirates'],
] as const

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] font-medium">{label}</label>
      {children}
      {error && <p className="mt-1.5 text-[13px] font-medium text-[#b42318]">{error}</p>}
    </div>
  )
}

const input = 'w-full rounded-xl border border-ink/15 bg-cream px-4 py-3 text-[16px] focus:border-espresso focus:outline-none aria-[invalid=true]:border-[#b42318]'

export default function Checkout() {
  useTitle('Checkout')
  const navigate = useNavigate()
  const { lines } = useCart()
  const user = useAuth((s) => s.user)
  const { currency } = useCurrency()
  const money = useMoney()
  const meta = useMeta()
  const sale = useSale()
  const subtotal = cartSubtotal(lines, sale)
  const saved = cartListTotal(lines) - subtotal

  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', address: '', city: '', state: '', country: currency === 'NGN' ? 'NG' : currency === 'GBP' ? 'GB' : currency === 'USD' ? 'US' : currency === 'CAD' ? 'CA' : 'IE' })
  const [method, setMethod] = useState<ShippingMethod>(currency === 'NGN' ? 'lagos' : 'international')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // Keep delivery method consistent with the country.
  useEffect(() => {
    if (form.country !== 'NG') setMethod('international')
    else if (method === 'international') setMethod('lagos')
  }, [form.country]) // eslint-disable-line react-hooks/exhaustive-deps

  const shipping = meta?.shipping
  const freeOver = meta?.freeLagosDeliveryOver ?? null
  const fee = !shipping ? 0 : method === 'lagos' && freeOver != null && subtotal >= freeOver ? 0 : shipping[method].fee
  const total = subtotal + fee

  const pay = useMutation({
    mutationFn: () =>
      api.checkout({
        items: lines.map((l) => ({ productId: l.productId, colour: l.colour, size: l.size, qty: l.qty })),
        customer: { name: form.name, email: form.email, phone: form.phone },
        shipping: { method, address: form.address, city: form.city, state: form.state, country: form.country },
        displayCurrency: currency,
      }),
    onSuccess: async (res) => {
      if (DEMO) return navigate(`/checkout/confirm?reference=${encodeURIComponent(res.reference)}`)
      const { default: PaystackPop } = await import('@paystack/inline-js')
      new PaystackPop().resumeTransaction(res.accessCode, {
        onSuccess: (tx) => navigate(`/checkout/confirm?reference=${encodeURIComponent(tx.reference)}`),
        onCancel: () => setErrors({ form: 'Payment was cancelled. Your bag is saved, so you can try again.' }),
        onError: (e) => setErrors({ form: e.message }),
      })
    },
    onError: (e) => {
      if (e instanceof ApiError && e.details) setErrors(Object.fromEntries(Object.entries(e.details).map(([k, v]) => [k, v[0]])))
      setErrors((x) => ({ ...x, form: e.message }))
    },
  })

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (form.name.trim().length < 2) e.name = 'Enter your full name.'
    if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter an email like name@example.com.'
    if (form.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a phone number with at least 10 digits, so the rider can reach you.'
    if (method !== 'pickup' && !form.address.trim()) e.address = 'Enter a delivery address.'
    if (method !== 'pickup' && !form.city.trim()) e.city = 'Enter a city.'
    setErrors(e)
    if (Object.keys(e).length === 0) pay.mutate()
  }

  if (lines.length === 0)
    return (
      <div className="mx-auto max-w-[640px] px-5 py-28 text-center">
        <h1 className="font-condensed text-[48px] font-extrabold">Your bag is empty</h1>
        <p className="mt-3 text-ink/65">Add a piece to your bag, then come back here to pay.</p>
        <Link to="/shop" className="mt-8 inline-block rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Shop new in</Link>
      </div>
    )

  const methods = (form.country === 'NG' ? (['lagos', 'nigeria', 'pickup'] as const) : (['international'] as const)) as readonly ShippingMethod[]

  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <h1 className="font-condensed text-[clamp(44px,6vw,80px)] font-extrabold leading-none tracking-[-0.02em]">Checkout</h1>
      <form onSubmit={submit} noValidate className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]">
        <div className="space-y-12">
          <section>
            <h2 className="text-[20px] font-semibold">Contact</h2>
            {!user && (
              <p className="mt-1 text-[14px] text-ink/60">
                Have an account? <Link to="/account?next=/checkout" className="font-medium text-ink underline underline-offset-4">Sign in</Link> to save your details.
              </p>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="name" label="Full name" error={errors.name}>
                  <input id="name" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} className={input} />
                </Field>
              </div>
              <Field id="email" label="Email" error={errors.email}>
                <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} className={input} />
              </Field>
              <Field id="phone" label="Phone (for the rider)" error={errors.phone}>
                <input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} aria-invalid={!!errors.phone} placeholder="0803 000 0000" className={input} />
              </Field>
            </div>
          </section>

          <section>
            <h2 className="text-[20px] font-semibold">Delivery</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="country" label="Country">
                  <select id="country" value={form.country} onChange={set('country')} className={input}>
                    {COUNTRIES.map(([code, name]) => (
                      <option key={code} value={code}>{name}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
            <fieldset className="mt-5 space-y-2">
              <legend className="sr-only">Delivery method</legend>
              {methods.map((m) => (
                <label key={m} className="flex cursor-pointer items-center justify-between rounded-xl border border-ink/15 px-4 py-3.5 has-[:checked]:border-espresso has-[:checked]:bg-espresso/[0.05]">
                  <span className="flex items-center gap-3">
                    <input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} className="accent-espresso" />
                    {shipping?.[m].label}
                  </span>
                  <span className="tabular text-ink/70">{m === 'lagos' && freeOver != null && subtotal >= freeOver ? 'Free' : shipping?.[m].fee === 0 ? 'Free' : money(shipping?.[m].fee ?? 0)}</span>
                </label>
              ))}
            </fieldset>
            {method !== 'pickup' && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field id="address" label="Address" error={errors.address}>
                    <input id="address" autoComplete="street-address" value={form.address} onChange={set('address')} aria-invalid={!!errors.address} className={input} />
                  </Field>
                </div>
                <Field id="city" label="City" error={errors.city}>
                  <input id="city" autoComplete="address-level2" value={form.city} onChange={set('city')} aria-invalid={!!errors.city} className={input} />
                </Field>
                <Field id="state" label={form.country === 'NG' ? 'State' : 'State, county or province'}>
                  <input id="state" autoComplete="address-level1" value={form.state} onChange={set('state')} className={input} />
                </Field>
              </div>
            )}
          </section>

          <section>
            <h2 className="text-[20px] font-semibold">Payment</h2>
            <p className="mt-1 text-[14px] text-ink/60">You'll pay in a secure Paystack window. Choose your method there.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [CreditCard, 'Card'],
                [Landmark, 'Bank transfer'],
                [Smartphone, 'USSD'],
                [Smartphone, 'Apple Pay'],
              ].map(([Icon, l]) => {
                const I = Icon as typeof CreditCard
                return (
                  <div key={l as string} className="flex items-center gap-2 rounded-xl border border-ink/10 px-3 py-3 text-[14px]">
                    <I className="size-4 text-mocha" />
                    {l as string}
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-[24px] bg-cream-dim p-6 lg:sticky lg:top-24">
          <h2 className="text-[18px] font-semibold">Order summary</h2>
          <ul className="mt-4 space-y-4">
            {lines.map((l) => (
              <li key={lineKey(l)} className="flex gap-3">
                <span className="relative size-16 shrink-0 overflow-hidden rounded-lg">
                  <ProductImage product={lineAsProduct(l)} />
                  <span className="tabular absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-ink text-[11px] font-semibold text-cream">{l.qty}</span>
                </span>
                <span className="min-w-0 flex-1 text-[14px]">
                  <span className="block font-semibold">{l.name}</span>
                  <span className="block text-ink/60">{l.colour}, size {l.size}</span>
                </span>
                <PriceTag info={{ price: salePrice(l.price, l.category, sale) * l.qty, was: salePrice(l.price, l.category, sale) < l.price ? l.price * l.qty : null, off: null }} chip={false} className="shrink-0 flex-col items-end text-[14px]" />
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-1.5 border-t border-ink/10 pt-4 text-[15px]">
            <div className="flex justify-between text-ink/70">
              <dt>Subtotal</dt>
              <dd className="tabular">{money(subtotal)}</dd>
            </div>
            {saved > 0 && (
              <div className="flex justify-between font-semibold text-sale">
                <dt>{sale?.name ?? 'Sale'} saving</dt>
                <dd className="tabular">−{money(saved)}</dd>
              </div>
            )}
            <div className="flex justify-between text-ink/70">
              <dt>Delivery</dt>
              <dd className="tabular">{fee === 0 ? 'Free' : money(fee)}</dd>
            </div>
            <div className="flex justify-between pt-1 text-[18px] font-semibold">
              <dt>Total</dt>
              <dd className="tabular">{money(total)}</dd>
            </div>
          </dl>
          {currency !== 'NGN' && <p className="mt-2 text-[13px] text-ink/60">You'll be charged {naira(total)}. Your bank converts it at its own rate.</p>}
          {errors.form && <p className="mt-4 rounded-xl bg-[#b42318]/10 px-4 py-3 text-[14px] font-medium text-[#b42318]">{errors.form}</p>}
          <button disabled={pay.isPending} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-espresso py-4 text-[16px] font-semibold text-cream disabled:cursor-wait disabled:opacity-80">
            <Lock className="size-4" />
            {pay.isPending ? 'Opening Paystack…' : `Pay ${naira(total)}`}
          </button>
          <p className="mt-3 text-center text-[12px] text-ink/50">Payments are processed securely by Paystack.{DEMO ? ' Demo mode: no real payment is taken.' : ''}</p>
        </aside>
      </form>
    </div>
  )
}
