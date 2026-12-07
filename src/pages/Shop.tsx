import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ProductCard, ProductGridSkeleton } from '../components/ProductCard'
import { api, type ProductQuery } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { allSizes, useTaxonomy } from '../lib/taxonomy'
import { useMoney } from '../lib/stores'

/** Used until the API sends the colours actually on sale. */
const FALLBACK_COLOURS = [
  ['Espresso', '#3b2a20'],
  ['Cream', '#efe6d8'],
  ['Washed black', '#2b2725'],
  ['Stone', '#b9aa96'],
  ['Olive', '#5d5a3c'],
  ['Sand', '#c8b08a'],
  ['Mocha', '#6f5443'],
  ['Bone', '#e6dccb'],
  ['Washed denim', '#5a6b7f'],
].map(([name, hex]) => ({ name, hex }))
const PRICES = [
  ['Under ₦40,000', 0, 40000],
  ['₦40,000 to ₦70,000', 40000, 70000],
  ['Over ₦70,000', 70000, 0],
] as const

const ALL: [string, string] = ['New in', 'Heavyweight essentials, made in small runs.']

function Filters({ category, params, toggle, setParam }: { category: string; params: URLSearchParams; toggle: (k: string, v: string) => void; setParam: (k: string, v: string | null) => void }) {
  const list = (k: string) => params.get(k)?.split(',').filter(Boolean) ?? []
  const taxonomy = useTaxonomy()
  const section = taxonomy.sections.find((s) => s.slug === category)
  // In a section, show its types and sizes; on New in, everything.
  const TYPES = taxonomy.types.filter((t) => !section || t.section === section.slug).map((t) => [t.slug, t.label] as const)
  const SIZES = section ? section.sizes : allSizes(taxonomy)
  const COLOURS = (taxonomy.colours?.length ? taxonomy.colours : FALLBACK_COLOURS).map((c) => [c.name, c.hex] as const)
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 font-semibold">Type</legend>
        <div className="space-y-2">
          {TYPES.map(([v, l]) => (
            <label key={v} className="flex cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" checked={list('type').includes(v)} onChange={() => toggle('type', v)} className="size-4 accent-espresso" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-semibold">Size</legend>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <button key={s} onClick={() => toggle('size', s)} aria-pressed={list('size').includes(s)} className={`tabular h-10 min-w-11 rounded-lg border px-3 text-[14px] font-medium ${list('size').includes(s) ? 'border-espresso bg-espresso text-cream' : 'border-ink/15 hover:border-ink/40'}`}>
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-semibold">Colour</legend>
        <div className="space-y-2">
          {COLOURS.map(([n, hex]) => (
            <label key={n} className="flex cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" checked={list('colour').includes(n)} onChange={() => toggle('colour', n)} className="sr-only" />
              <span className={`size-5 rounded-full ring-offset-2 ring-offset-cream ${list('colour').includes(n) ? 'ring-2 ring-espresso' : ''}`} style={{ background: hex, boxShadow: 'inset 0 0 0 1px rgba(31,22,17,0.15)' }} />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-semibold">Price</legend>
        <div className="space-y-2">
          {PRICES.map(([l, min, max]) => {
            const active = params.get('min') === String(min || '') && params.get('max') === String(max || '')
            return (
              <label key={l} className="flex cursor-pointer items-center gap-3 text-[15px]">
                <input
                  type="radio"
                  name="price"
                  checked={active}
                  onChange={() => {
                    setParam('min', min ? String(min) : '')
                    setParam('max', max ? String(max) : '')
                  }}
                  className="size-4 accent-espresso"
                />
                {l}
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}

export default function Shop() {
  const { category = 'all' } = useParams()
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState(false)
  const money = useMoney()
  const taxonomy = useTaxonomy()
  const section = taxonomy.sections.find((s) => s.slug === category)
  const [title, intro] = section ? [section.label, section.blurb] : ALL
  useTitle(title)

  const list = (k: string) => params.get(k)?.split(',').filter(Boolean)
  const query: ProductQuery = {
    category: category === 'all' ? undefined : category,
    type: list('type'),
    size: list('size'),
    colour: list('colour'),
    min: Number(params.get('min')) || undefined,
    max: Number(params.get('max')) || undefined,
    q: params.get('q') ?? undefined,
    sort: (params.get('sort') as ProductQuery['sort']) ?? 'new',
  }
  const { data, isLoading } = useQuery({ queryKey: ['products', query], queryFn: () => api.products(query) })

  const setParam = (k: string, v: string | null) =>
    setParams(
      (p) => {
        if (v) p.set(k, v)
        else p.delete(k)
        return p
      },
      { replace: true },
    )
  const toggle = (k: string, v: string) => {
    const cur = list(k) ?? []
    setParam(k, (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(','))
  }
  const activeCount = ['type', 'size', 'colour'].reduce((n, k) => n + (list(k)?.length ?? 0), 0) + (params.get('min') || params.get('max') ? 1 : 0)
  const clearAll = () => setParams(params.get('q') ? { q: params.get('q')! } : {}, { replace: true })

  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <nav className="text-[14px] text-ink/55" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Home</Link> <span aria-hidden="true">/</span> <span className="text-ink">{title}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-condensed text-[clamp(44px,6vw,88px)] font-extrabold leading-[0.9] tracking-[-0.02em]">{params.get('q') ? `“${params.get('q')}”` : title}</h1>
          <p className="mt-3 max-w-[52ch] text-[17px] text-ink/70">{params.get('q') ? `Search results across the collection.` : intro}</p>
        </div>
        <div className="flex gap-2">
          {[{ slug: 'all', label: 'All' }, ...taxonomy.sections].map((c) => (
            <Link key={c.slug} to={c.slug === 'all' ? '/shop' : `/shop/${c.slug}`} className={`rounded-full px-4 py-2 text-[14px] font-medium ${category === c.slug ? 'bg-espresso text-cream' : 'border border-ink/15 hover:border-ink/40'}`}>
              {c.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-10 flex items-center justify-between border-y border-ink/10 py-3">
        <button onClick={() => setSheet(true)} className="flex items-center gap-2 text-[15px] font-medium lg:hidden">
          <SlidersHorizontal className="size-4" />
          Filters{activeCount ? ` (${activeCount})` : ''}
        </button>
        <p className="hidden text-[15px] text-ink/60 lg:block">{isLoading ? 'Loading…' : `${data?.total ?? 0} pieces`}</p>
        <label className="flex items-center gap-2 text-[15px]">
          <span className="text-ink/60">Sort</span>
          <select value={query.sort} onChange={(e) => setParam('sort', e.target.value === 'new' ? null : e.target.value)} className="bg-transparent font-medium focus:outline-none">
            <option value="new">Newest</option>
            <option value="price-asc">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
          </select>
        </label>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <Filters category={category} params={params} toggle={toggle} setParam={setParam} />
            {activeCount > 0 && <button onClick={clearAll} className="mt-8 text-[14px] font-medium underline underline-offset-4">Clear all filters</button>}
          </div>
        </aside>
        <div>
          {isLoading ? (
            <ProductGridSkeleton count={6} />
          ) : data?.items.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 xl:grid-cols-3">
              {data.items.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] bg-cream-dim px-6 py-16 text-center">
              {activeCount || params.get('q') ? (
                <>
                  <p className="text-[18px] font-semibold">No pieces match these filters</p>
                  <p className="mt-2 text-ink/60">Remove a size or colour, or clear everything to see the full collection.</p>
                  <button onClick={clearAll} className="mt-6 rounded-full bg-espresso px-6 py-3 font-semibold text-cream">Clear filters</button>
                </>
              ) : (
                <>
                  <p className="text-[18px] font-semibold">Nothing in {title} yet</p>
                  <p className="mt-2 text-ink/60">New pieces are on the way. Get a reminder on the Drops page, or see what's in now.</p>
                  <Link to="/shop" className="mt-6 inline-block rounded-full bg-espresso px-6 py-3 font-semibold text-cream">See everything</Link>
                </>
              )}
            </div>
          )}
          {data && data.items.length > 0 && <p className="mt-12 text-center text-[14px] text-ink/55">Prices shown in your chosen currency. From {money(Math.min(...data.items.map((p) => p.price)))}.</p>}
        </div>
      </div>

      <AnimatePresence>
        {sheet && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-espresso-deep/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(false)} />
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col rounded-t-[28px] bg-cream">
              <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
                <p className="font-condensed text-[26px] font-extrabold">Filters</p>
                <button onClick={() => setSheet(false)} aria-label="Close filters" className="grid size-10 place-items-center">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-6">
                <Filters category={category} params={params} toggle={toggle} setParam={setParam} />
              </div>
              <div className="flex gap-3 border-t border-ink/10 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                <button onClick={clearAll} className="flex-1 rounded-full border border-ink/20 py-3.5 font-semibold">Clear</button>
                <button onClick={() => setSheet(false)} className="flex-[2] rounded-full bg-espresso py-3.5 font-semibold text-cream">Show {data?.total ?? 0} pieces</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
