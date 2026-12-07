import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, MessageCircle, Minus, Plus, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ProductImage } from '../components/art'
import { ProductCard } from '../components/ProductCard'
import { api } from '../lib/api'
import { sectionLabel, useTaxonomy } from '../lib/taxonomy'
import { useMeta, useSale, useTitle, useWhatsApp } from '../lib/hooks'
import { priceInfo } from '../lib/sale'
import { PriceTag } from '../components/PriceTag'
import { SaleNote } from '../components/SaleNote'
import { naira, useCart, useCurrency } from '../lib/stores'

function Accordion({ title, children, open: initial = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial)
  return (
    <div className="border-b border-ink/10">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between py-4 text-left font-semibold">
        {title}
        <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="pb-5 text-[15px] leading-relaxed text-ink/70">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function ProductPage() {
  const { slug = '' } = useParams()
  const taxonomy = useTaxonomy()
  const meta = useMeta()
  const [params] = useSearchParams()
  const { data, isLoading, isError } = useQuery({ queryKey: ['product', slug], queryFn: () => api.product(slug) })
  const sale = useSale()
  const currency = useCurrency((s) => s.currency)
  const wa = useWhatsApp()
  const add = useCart((s) => s.add)
  const setOpen = useCart((s) => s.setOpen)
  const [colour, setColour] = useState(0)
  const [view, setView] = useState(0)
  const [size, setSize] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const [error, setError] = useState('')
  const p = data?.product
  useTitle(p?.name ?? '')

  useEffect(() => {
    if (!p) return
    const i = p.colours.findIndex((c) => c.name === params.get('colour'))
    setColour(i >= 0 ? i : 0)
    setSize(null)
    setQty(1)
    setView(0)
    window.scrollTo(0, 0)
  }, [p, params])

  if (isLoading)
    return (
      <div className="mx-auto grid max-w-[1400px] gap-10 px-5 py-10 md:grid-cols-2 md:px-8">
        <div className="aspect-[4/5] animate-pulse rounded-[24px] bg-cream-dim" />
        <div className="space-y-4 pt-8">
          <div className="h-12 w-2/3 animate-pulse rounded bg-cream-dim" />
          <div className="h-6 w-1/4 animate-pulse rounded bg-cream-dim" />
        </div>
      </div>
    )
  if (isError || !p)
    return (
      <div className="mx-auto max-w-[640px] px-5 py-28 text-center">
        <h1 className="font-condensed text-[48px] font-extrabold">This piece is not available</h1>
        <p className="mt-3 text-ink/65">It may have sold out or been moved. Browse the rest of the collection instead.</p>
        <Link to="/shop" className="mt-8 inline-block rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Shop new in</Link>
      </div>
    )

  const c = p.colours[colour]
  const sizeInfo = p.sizes.find((s) => s.label === size)
  const addToBag = () => {
    if (!size) return setError('Choose a size to add this to your bag.')
    setError('')
    add({ productId: p._id, slug: p.slug, name: p.name, price: p.price, category: p.category, colour: c.name, colourHex: c.hex, size, art: p.art, type: p.type, image: c.images[0] }, qty)
    setOpen(true)
  }

  return (
    <div className="pb-24">
      <div className="mx-auto max-w-[1400px] px-5 pt-8 md:px-8">
        <nav className="text-[14px] text-ink/55" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-ink">Home</Link> / <Link to={`/shop/${p.category}`} className="hover:text-ink">{sectionLabel(taxonomy, p.category)}</Link> / <span className="text-ink">{p.name}</span>
        </nav>
      </div>

      <div className="mx-auto mt-6 grid max-w-[1400px] gap-10 px-5 md:grid-cols-[1.15fr_1fr] md:gap-14 md:px-8">
        {/* Gallery */}
        <div className="md:sticky md:top-24 md:self-start">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[24px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`${colour}-${view}`} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <ProductImage product={p} colourIndex={colour} view={view} />
              </motion.div>
            </AnimatePresence>
            {p.badge && <span className="absolute left-4 top-4 rounded-full bg-cream px-3 py-1 text-[13px] font-semibold">{p.badge}</span>}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {[0, 1, 2].map((v) => (
              <button key={v} onClick={() => setView(v)} aria-label={['Front', 'Close-up of the fabric', 'Flat lay'][v]} aria-pressed={view === v} className={`aspect-square overflow-hidden rounded-xl ring-offset-2 ring-offset-cream ${view === v ? 'ring-2 ring-espresso' : 'opacity-80 hover:opacity-100'}`}>
                <ProductImage product={p} colourIndex={colour} view={v} />
              </button>
            ))}
          </div>
        </div>

        {/* Details */}
        <div>
          <p className="text-[15px] text-ink/60">{p.collectionName}</p>
          <h1 className="font-condensed mt-2 text-[clamp(40px,5vw,64px)] font-extrabold leading-[0.95] tracking-[-0.02em]">{p.name}</h1>
          <div className="mt-4"><PriceTag info={priceInfo(p, sale)} size="lg" /></div>
          {sale && priceInfo(p, sale).price < p.price && <SaleNote sale={sale} />}
          {currency !== 'NGN' && <p className="mt-1 text-[14px] text-ink/55">Charged in naira at checkout. Your bank converts at its own rate.</p>}
          <p className="mt-6 max-w-[52ch] text-[16px] leading-relaxed text-ink/75">{p.description}</p>

          <div className="mt-8">
            <p className="font-semibold">
              Colour: <span className="font-normal text-ink/70">{c.name}</span>
            </p>
            <div className="mt-3 flex gap-2.5">
              {p.colours.map((x, i) => (
                <button key={x.name} onClick={() => setColour(i)} aria-label={x.name} aria-pressed={i === colour} className={`size-9 rounded-full ring-offset-2 ring-offset-cream ${i === colour ? 'ring-2 ring-espresso' : ''}`} style={{ background: x.hex, boxShadow: 'inset 0 0 0 1px rgba(31,22,17,0.15)' }} />
              ))}
            </div>
          </div>

          <div className="mt-8">
            <div className="flex items-baseline justify-between">
              <p className="font-semibold">Size</p>
              <span className="text-[14px] text-ink/60">{p.fit}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {p.sizes.map((s) => (
                <button
                  key={s.label}
                  disabled={s.stock === 0}
                  onClick={() => {
                    setSize(s.label)
                    setError('')
                  }}
                  aria-pressed={size === s.label}
                  className={`tabular h-12 min-w-14 rounded-xl border px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:text-ink/25 disabled:line-through ${size === s.label ? 'border-espresso bg-espresso text-cream' : 'border-ink/15 hover:border-ink/40'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {sizeInfo && sizeInfo.stock <= 3 && <p className="mt-2 text-[14px] font-medium text-ink">Only {sizeInfo.stock} left in {sizeInfo.label}.</p>}
            {error && <p className="mt-2 text-[14px] font-medium text-[#b42318]">{error}</p>}
          </div>

          <div className="mt-8 flex gap-3">
            <div className="flex items-center rounded-full border border-ink/15">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="grid size-12 place-items-center" aria-label="Decrease quantity">
                <Minus className="size-4" />
              </button>
              <span className="tabular w-6 text-center font-semibold" aria-live="polite">{qty}</span>
              <button onClick={() => setQty(Math.min(sizeInfo?.stock ?? 10, qty + 1))} className="grid size-12 place-items-center" aria-label="Increase quantity">
                <Plus className="size-4" />
              </button>
            </div>
            <button onClick={addToBag} className="flex-1 rounded-full bg-espresso py-4 text-[16px] font-semibold text-cream transition-transform active:scale-[0.98]">Add to bag</button>
          </div>
          <a href={wa(`Hi Dera, I'd like to order the ${p.name} in ${c.name}${size ? `, size ${size}` : ''}.`)} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-center gap-2 rounded-full border border-palm/40 py-4 text-[16px] font-semibold text-palm transition-colors hover:bg-palm/5">
            <MessageCircle className="size-[18px]" />
            Order on WhatsApp
          </a>

          <p className="mt-6 flex gap-3 text-[14px] text-ink/70">
            <Truck className="size-[18px] shrink-0 text-ink/50" />
            {currency === 'NGN' ? `Lagos in 1 to 2 days, rest of Nigeria in 2 to 5 days.${meta?.freeLagosDeliveryOver != null ? ` Free Lagos delivery over ${naira(meta.freeLagosDeliveryOver)}.` : ''}` : 'Ships worldwide by DHL in 5 to 10 days, with tracking.'}
          </p>

          <div className="mt-8 border-t border-ink/10">
            <Accordion title="Details" open>{p.description} Made in small runs.</Accordion>
            <Accordion title="Fit">{p.fit}</Accordion>
            <Accordion title="Care">{p.care}</Accordion>
            <Accordion title="Delivery and returns">Pay by card, bank transfer, USSD or Apple Pay, secured by Paystack. Return unworn pieces within 14 days from your account. In Lagos, a rider collects them.</Accordion>
          </div>
        </div>
      </div>

      {data.related.length > 0 && (
        <section className="mx-auto mt-24 max-w-[1400px] px-5 md:px-8">
          <h2 className="font-condensed text-[clamp(32px,4vw,52px)] font-extrabold leading-none tracking-[-0.02em]">Complete the look</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4">
            {data.related.map((r) => (
              <ProductCard key={r._id} product={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
