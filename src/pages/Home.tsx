import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Globe, MessageCircle, ShieldCheck, Truck } from 'lucide-react'
import { useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { GarmentArt, ProductImage } from '../components/art'
import { HeroSlideshow } from '../components/HeroSlideshow'
import { ProductCard } from '../components/ProductCard'
import { pad, useCountdown } from '../components/useCountdown'
import { api } from '../lib/api'
import { useTaxonomy } from '../lib/taxonomy'
import { useSale, useTitle } from '../lib/hooks'
import { priceInfo, salePrice } from '../lib/sale'
import { PriceTag } from '../components/PriceTag'
import { useCart, useMoney } from '../lib/stores'
import type { Product } from '../lib/types'

function SectionHead({ title, body, link }: { title: string; body?: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div>
        <h2 className="font-condensed text-[clamp(36px,4.5vw,64px)] font-extrabold leading-[0.95] tracking-[-0.02em]">{title}</h2>
        {body && <p className="mt-3 max-w-[48ch] text-[17px] text-ink/70">{body}</p>}
      </div>
      {link && (
        <Link to={link.to} className="text-[15px] font-semibold underline decoration-ink/30 underline-offset-[6px] hover:decoration-ink">
          {link.label}
        </Link>
      )}
    </div>
  )
}

/** Tile colours, in turn: cream, espresso, sand, bone. */
const TILE_COLOURS = [
  { bg: '#ece2d3', fill: '#3b2a20' },
  { bg: '#3b2a20', fill: '#b9aa96' },
  { bg: '#e0d2bf', fill: '#5a6b7f' },
  { bg: '#e6dccb', fill: '#6f5443' },
]

/** One tile per section from the admin, plus the summer edit while there are only two sections. */
function Categories() {
  const taxonomy = useTaxonomy()
  const tiles = taxonomy.sections.map((s, i) => {
    const types = taxonomy.types.filter((t) => t.section === s.slug)
    const pick = types.find((t) => t.shape === 'hoodie' || t.shape === 'cargo') ?? types[0]
    const names = types.map((t) => t.label.toLowerCase())
    const note = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? s.blurb)
    return { label: s.label, to: `/shop/${s.slug}`, ...TILE_COLOURS[i % TILE_COLOURS.length], garment: pick?.shape ?? 'tee', note: note.charAt(0).toUpperCase() + note.slice(1) }
  })
  const has = (slug: string) => taxonomy.types.some((t) => t.slug === slug)
  if (tiles.length === 2 && has('jorts') && has('armless')) tiles.push({ label: 'Summer edit', to: '/shop?type=jorts,armless', ...TILE_COLOURS[2], garment: 'jorts', note: 'Jorts and armless tees' })
  return (
    <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8 md:py-24">
      <div className={`grid gap-4 ${tiles.length === 2 ? 'md:grid-cols-2' : tiles.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'}`}>
        {tiles.map((t) => (
          <Link key={t.label} to={t.to} className="group relative aspect-[4/5] overflow-hidden rounded-[24px] md:aspect-[3/4]" style={{ background: t.bg }}>
            <div className="absolute inset-x-[14%] top-[8%] bottom-[22%] transition-transform duration-700 ease-[var(--ease-cloth)] group-hover:scale-[1.04]">
              <GarmentArt garment={t.garment} fill={t.fill} className="h-full w-full" />
            </div>
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-6" style={{ color: t.bg === '#3b2a20' ? '#f5efe6' : '#1f1611' }}>
              <div>
                <p className="font-condensed text-[34px] font-extrabold leading-none">{t.label}</p>
                <p className="mt-1.5 text-[14px] opacity-75">{t.note}</p>
              </div>
              <span className="grid size-11 place-items-center rounded-full border border-current/30 transition-colors group-hover:bg-current/10">
                <ArrowRight className="size-5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

function NewArrivals({ products }: { products: Product[] }) {
  const rail = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section className="py-8 md:py-12">
      <div className="mx-auto max-w-[1400px] px-5 md:px-8">
        <div className="flex items-end justify-between gap-6">
          <SectionHead title="New arrivals" body="Made in small runs. When a piece sells out, it rarely comes back." />
          <div className="hidden gap-2 md:flex">
            <button onClick={() => scroll(-1)} className="grid size-11 place-items-center rounded-full border border-ink/20 hover:border-ink/50" aria-label="Scroll left">
              <ArrowLeft className="size-5" />
            </button>
            <button onClick={() => scroll(1)} className="grid size-11 place-items-center rounded-full border border-ink/20 hover:border-ink/50" aria-label="Scroll right">
              <ArrowRight className="size-5" />
            </button>
          </div>
        </div>
      </div>
      <div ref={rail} className="no-scrollbar mt-10 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 md:scroll-px-8 md:px-[max(2rem,calc((100vw-1400px)/2+2rem))]">
        {products.map((p) => (
          <div key={p._id} className="w-[68vw] max-w-[320px] shrink-0 snap-start sm:w-[42vw]">
            <ProductCard product={p} />
          </div>
        ))}
        <Link to="/shop" className="grid w-[50vw] max-w-[240px] shrink-0 snap-start place-items-center rounded-[18px] border border-dashed border-ink/20 text-center font-semibold hover:border-ink/50">
          <span>
            See all
            <br />
            new arrivals
          </span>
        </Link>
      </div>
    </section>
  )
}

function ShopTheLook({ products }: { products: Product[] }) {
  const money = useMoney()
  const sale = useSale()
  const add = useCart((s) => s.add)
  const look = ['third-mainland-hoodie', 'eko-heavyweight-tee', 'lekki-cargo-pant'].map((s) => products.find((p) => p.slug === s)).filter(Boolean) as Product[]
  if (look.length < 3) return null
  const total = look.reduce((n, p) => n + salePrice(p.price, p.category, sale), 0)
  const usual = (p: Product) => (p.sizes.find((s) => s.label === 'M' || s.label === '32') ?? p.sizes[1] ?? p.sizes[0]).label
  return (
    <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8 md:py-28">
      <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16">
        <div className="relative grid aspect-[4/5] grid-cols-2 grid-rows-2 gap-3 md:aspect-square">
          <Link to={`/product/${look[0].slug}`} className="row-span-2 overflow-hidden rounded-[22px]">
            <ProductImage product={look[0]} />
          </Link>
          <Link to={`/product/${look[1].slug}`} className="overflow-hidden rounded-[22px]">
            <ProductImage product={look[1]} />
          </Link>
          <Link to={`/product/${look[2].slug}`} className="overflow-hidden rounded-[22px]">
            <ProductImage product={look[2]} />
          </Link>
        </div>
        <div>
          <SectionHead title="Shop the look" body="The three pieces from the opening scene of the campaign film. Add them one by one or all together." />
          <ul className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
            {look.map((p) => (
              <li key={p._id}>
                <Link to={`/product/${p.slug}`} className="flex items-center gap-4 py-4">
                  <span className="size-14 shrink-0 overflow-hidden rounded-xl">
                    <ProductImage product={p} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="block text-[14px] text-ink/60">{p.colours[0].name}</span>
                  </span>
                  <PriceTag info={priceInfo(p, sale)} chip={false} className="shrink-0 flex-col items-end text-[15px]" />
                </Link>
              </li>
            ))}
          </ul>
          <button
            onClick={() => look.forEach((p) => add({ productId: p._id, slug: p.slug, name: p.name, price: p.price, category: p.category, colour: p.colours[0].name, colourHex: p.colours[0].hex, size: usual(p), art: p.art, type: p.type }))}
            className="mt-8 w-full rounded-full bg-espresso px-6 py-4 text-[16px] font-semibold text-cream transition-transform active:scale-[0.98] sm:w-auto"
          >
            Add the full look, {money(total)}
          </button>
          <p className="mt-3 text-[14px] text-ink/55">Adds size M tops and a 32 waist. For other sizes, open each piece.</p>
        </div>
      </div>
    </section>
  )
}

function DropBanner() {
  const { data: drop } = useQuery({ queryKey: ['drop'], queryFn: api.nextDrop })
  const target = useMemo(() => (drop ? new Date(drop.opensAt) : new Date()), [drop])
  const t = useCountdown(target)
  if (!drop) return null
  const p = drop.products[0]
  return (
    <section className="bg-espresso text-cream">
      <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-5 py-16 md:grid-cols-[1fr_auto] md:px-8 md:py-20">
        <div>
          <p className="text-[15px] text-cream/70">Next drop</p>
          <h2 className="font-condensed mt-2 text-[clamp(36px,4.5vw,64px)] font-extrabold leading-[0.95] tracking-[-0.02em]">{drop.name}</h2>
          <p className="mt-4 max-w-[46ch] text-[17px] text-cream/75">{drop.description}</p>
          <div className="tabular mt-8 flex gap-8 font-condensed text-[44px] font-bold leading-none">
            {[
              [t.days, 'days'],
              [t.hours, 'hours'],
              [t.minutes, 'minutes'],
            ].map(([v, l]) => (
              <div key={l as string}>
                {pad(v as number)}
                <p className="mt-2 font-sans text-[13px] font-normal text-cream/60">{l}</p>
              </div>
            ))}
          </div>
          <Link to="/drops" className="mt-8 inline-block rounded-full bg-cream px-6 py-3.5 text-[15px] font-semibold text-ink">Get a reminder</Link>
        </div>
        {p && (
          <Link to={`/product/${p.slug}`} className="block aspect-[4/5] w-full overflow-hidden rounded-[24px] md:w-[340px]">
            <ProductImage product={p} />
          </Link>
        )}
      </div>
    </section>
  )
}

function CommunityStrip() {
  const { data: posts = [] } = useQuery({ queryKey: ['community'], queryFn: api.community })
  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-[1400px] px-5 md:px-8">
        <SectionHead title="Worn in Lagos, and beyond" body="Fits from people who wear Dera. Post yours from your account and we feature one every week." link={{ to: '/community', label: 'See the community' }} />
      </div>
      <div className="no-scrollbar mt-10 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 md:scroll-px-8 md:px-[max(2rem,calc((100vw-1400px)/2+2rem))]">
        {posts.map((p) => (
          <Link to="/community" key={p._id} className="w-[60vw] max-w-[280px] shrink-0 snap-start">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[20px]" style={{ background: p.art?.bg ?? '#ebe3d6' }}>
              {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : p.art && <GarmentArt garment={p.art.garment} fill={p.art.fill} className="absolute inset-[14%] h-[72%] w-[72%]" />}
            </div>
            <p className="mt-3 font-semibold">{p.handle}</p>
            <p className="text-[14px] text-ink/60">{p.place}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

function Services() {
  const items = [
    { icon: Truck, title: 'Delivery across Nigeria', body: 'Lagos in 1 to 2 days, everywhere else in 2 to 5.' },
    { icon: Globe, title: 'Shipping worldwide', body: 'DHL to the UK, US, Canada and Europe in 5 to 10 days.' },
    { icon: ShieldCheck, title: 'Pay how you like', body: 'Card, bank transfer, USSD or Apple Pay, secured by Paystack.' },
    { icon: MessageCircle, title: 'Order on WhatsApp', body: 'Message us a piece and size, and we send a payment link.' },
  ]
  return (
    <section className="border-y border-ink/10">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-5 py-12 sm:grid-cols-2 md:px-8 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex gap-4">
            <Icon className="mt-0.5 size-5 shrink-0 text-mocha" strokeWidth={1.75} />
            <div>
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-[14px] text-ink/65">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Home() {
  useTitle('')
  const { data: slides } = useQuery({ queryKey: ['hero'], queryFn: api.heroSlides })
  const { data: featured } = useQuery({ queryKey: ['products', 'featured'], queryFn: () => api.products({ featured: true }) })
  const { data: all } = useQuery({ queryKey: ['products', 'all'], queryFn: () => api.products({}) })
  return (
    <>
      {slides?.length ? <HeroSlideshow slides={slides} /> : <div className="h-[calc(100svh-36px)] min-h-[600px] animate-pulse bg-espresso-deep" />}
      <Services />
      <Categories />
      {featured && <NewArrivals products={featured.items} />}
      {all && <ShopTheLook products={all.items} />}
      <DropBanner />
      <CommunityStrip />
    </>
  )
}
