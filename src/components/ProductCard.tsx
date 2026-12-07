import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePrice, useSale } from '../lib/hooks'
import { useCart } from '../lib/stores'
import { PriceTag } from './PriceTag'
import type { Product } from '../lib/types'
import { ProductImage } from './art'

export function ProductCard({ product: p }: { product: Product }) {
  const info = usePrice(p)
  const sale = useSale()
  const add = useCart((s) => s.add)
  const [colour, setColour] = useState(0)
  const [hover, setHover] = useState(false)
  const c = p.colours[colour]

  return (
    <article className="group" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="relative">
        <Link to={`/product/${p.slug}?colour=${encodeURIComponent(c.name)}`} className="block aspect-[4/5] overflow-hidden rounded-[18px]" aria-label={`${p.name}, ${c.name}`}>
          <ProductImage product={p} colourIndex={colour} view={hover ? 2 : 0} className="transition-transform duration-700 ease-[var(--ease-cloth)] group-hover:scale-[1.03]" />
        </Link>
        {info.was && sale && info.price < p.price ? (
          <span className="tabular pointer-events-none absolute left-3 top-3 rounded-full bg-sale px-2.5 py-1 text-[12px] font-semibold text-cream">−{info.off}%</span>
        ) : p.badge && (
          <span className={`pointer-events-none absolute left-3 top-3 rounded-full px-2.5 py-1 text-[12px] font-semibold ${p.badge === 'Low stock' ? 'bg-ink text-cream' : p.badge === 'Drop 04' ? 'bg-espresso text-cream' : 'bg-cream text-ink'}`}>
            {p.badge}
          </span>
        )}
        <div className="absolute inset-x-3 bottom-3 hidden translate-y-2 gap-1 rounded-2xl bg-cream/95 p-1.5 opacity-0 shadow-lg backdrop-blur transition-all duration-300 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 md:flex">
          {p.sizes.map((s) => (
            <button
              key={s.label}
              disabled={s.stock === 0}
              onClick={() => add({ productId: p._id, slug: p.slug, name: p.name, price: p.price, category: p.category, colour: c.name, colourHex: c.hex, size: s.label, art: p.art, type: p.type, image: c.images[0] })}
              className="tabular min-w-0 flex-1 rounded-lg py-1.5 text-[13px] font-semibold hover:bg-espresso hover:text-cream disabled:text-ink/25 disabled:line-through disabled:hover:bg-transparent"
              aria-label={`Add ${p.name} size ${s.label}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-x-3 sm:flex-row sm:items-start sm:justify-between">
        <Link to={`/product/${p.slug}`} className="min-w-0">
          <p className="font-semibold">{p.name}</p>
          <p className="text-[14px] text-ink/60">{p.colours.length > 1 ? `${p.colours.length} colours` : c.name}</p>
          <PriceTag info={info} chip={false} className="mt-0.5 text-[15px] sm:hidden" />
        </Link>
        <PriceTag info={info} chip={false} className="hidden shrink-0 flex-col items-end text-[15px] sm:flex" />
      </div>
      {p.colours.length > 1 && (
        <div className="mt-2 flex gap-1.5">
          {p.colours.map((x, i) => (
            <button
              key={x.name}
              onClick={() => setColour(i)}
              aria-label={x.name}
              aria-pressed={i === colour}
              className={`size-4 rounded-full ring-offset-2 ring-offset-cream ${i === colour ? 'ring-1 ring-ink' : ''}`}
              style={{ background: x.hex, boxShadow: 'inset 0 0 0 1px rgba(31,22,17,0.15)' }}
            />
          ))}
        </div>
      )}
    </article>
  )
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-[18px] bg-cream-dim" />
          <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-cream-dim" />
          <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-cream-dim" />
        </div>
      ))}
    </div>
  )
}
