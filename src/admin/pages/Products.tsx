import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Plus, Search, Shapes, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ProductImage } from '../../components/art'
import { ApiError } from '../../lib/api'
import { useStaffAuth } from '../../lib/stores'
import { sectionLabel, typeLabel, useTaxonomy } from '../../lib/taxonomy'
import type { Product, Taxonomy } from '../../lib/types'
import { adminApi, type ProductInput } from '../api'
import { AddSection, AddType, ManageTaxonomy } from '../Taxonomy'
import { Button, Card, Drawer, Empty, Field, inputCls, money, PageHead, Toggle } from '../ui'

type P = Product & { active?: boolean }
const BADGES = ['New', 'Low stock', 'Back in stock', 'Limited', 'Last pieces', 'Drop 04']
/** The middle of a size run, as the starting sizes for a new product (S M L XL from XS to XXL). */
const startSizes = (run: string[]) => (run.length > 4 ? run.slice(1, 5) : run)
const stockOf = (p: Product) => p.sizes.reduce((n, s) => n + s.stock, 0)

const blank = (t: Taxonomy): ProductInput => ({
  slug: '',
  name: '',
  description: '',
  category: t.sections[0]?.slug ?? 'tops',
  type: t.types.find((x) => x.section === t.sections[0]?.slug)?.slug ?? 'tee',
  price: 0,
  colours: [{ name: 'Espresso', hex: '#3b2a20', images: [] }],
  sizes: startSizes(t.sections[0]?.sizes ?? ['S', 'M', 'L', 'XL']).map((label) => ({ label, stock: 0 })),
  fit: '',
  care: '',
  badge: null,
  featured: false,
  active: true,
  art: { bg: '#e0d2bf' },
})

function ImageField({ images, onChange }: { images: string[]; onChange: (v: string[]) => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const up = useMutation({ mutationFn: (file: File) => adminApi.upload(file, 'products'), onSuccess: (u) => onChange([...images, u]), onError: (e) => setError((e as Error).message) })
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {images.map((src, i) => (
          <div key={src} className="group relative size-16 overflow-hidden rounded-lg border border-ink/10">
            <img src={src} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => onChange(images.filter((_, k) => k !== i))} className="absolute inset-0 grid place-items-center bg-ink/60 text-cream opacity-0 group-hover:opacity-100" aria-label="Remove image">
              <Trash2 className="size-4" />
            </button>
            {i === 0 && <span className="absolute bottom-0 inset-x-0 bg-ink/70 text-center text-[10px] text-cream">Main</span>}
          </div>
        ))}
        <label className="grid size-16 cursor-pointer place-items-center rounded-lg border border-dashed border-ink/25 text-ink/50 hover:border-ink/50" title="Upload to Cloudinary">
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && (setError(''), up.mutate(e.target.files[0]))} />
          {up.isPending ? <span className="text-[11px]">Uploading</span> : <ImagePlus className="size-5" />}
        </label>
      </div>
      <div className="mt-2 flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Or paste an image URL" className={`${inputCls} py-2 text-[13px]`} />
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            if (!/^https?:\/\//.test(url)) return setError('Paste a full link starting with https://')
            onChange([...images, url])
            setUrl('')
            setError('')
          }}
        >
          Add
        </Button>
      </div>
      {error && <p className="mt-1 text-[12px] text-[#b42318]">{error}</p>}
    </div>
  )
}

function Editor({ product, onDone }: { product: P | null; onDone: () => void }) {
  const qc = useQueryClient()
  const taxonomy = useTaxonomy()
  // Support can add and edit products, but cost prices and the section/type lists belong to admins.
  const isAdmin = useStaffAuth((a) => a.user?.role === 'admin')
  const [f, setF] = useState<ProductInput>(() => (product ? structuredClone({ ...product, active: product.active !== false }) : blank(taxonomy)))
  const [adding, setAdding] = useState<'section' | 'type' | null>(null)
  const [newSize, setNewSize] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [archive, setArchive] = useState(false)
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setF((x) => ({ ...x, [k]: v }))

  const save = useMutation({
    mutationFn: () => adminApi.saveProduct(product?._id ?? null, f),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] })
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      onDone()
    },
    onError: (e) => {
      if (e instanceof ApiError && e.details) setErrors(Object.fromEntries(Object.entries(e.details).map(([k, v]) => [k, v[0]])))
      setErrors((x) => ({ ...x, form: (e as Error).message }))
    },
  })
  const doArchive = useMutation({
    mutationFn: () => adminApi.archiveProduct(product!._id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'products'] })
      onDone()
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = 'Give the product a name.'
    if (!/^[a-z0-9-]+$/.test(f.slug)) er.slug = 'Use lowercase letters, numbers and dashes, like lekki-cargo-pant.'
    if (f.description.trim().length < 10) er.description = 'Write at least a sentence about the piece.'
    if (!f.price || f.price < 100) er.price = 'Enter the price in naira.'
    if (!f.colours.length || f.colours.some((c) => !c.name.trim())) er.colours = 'Every colour needs a name.'
    if (!f.sizes.length) er.sizes = 'Add at least one size.'
    if (!f.type) er.type = 'Pick a type, or add a new one.'
    setErrors(er)
    if (!Object.keys(er).length) save.mutate()
  }

  const section = taxonomy.sections.find((s) => s.slug === f.category)
  const sectionTypes = taxonomy.types.filter((x) => x.section === f.category)
  // The section's sizes, then any extra sizes this product has (like 3XL or One size).
  const sizeSet = [...new Set([...(section?.sizes ?? []), ...f.sizes.map((s) => s.label)])]
  const changeSection = (slug: string) =>
    setF((x) => {
      const run = taxonomy.sections.find((s) => s.slug === slug)?.sizes ?? []
      const untouched = x.sizes.every((s) => s.stock === 0)
      return { ...x, category: slug, type: taxonomy.types.find((t) => t.section === slug)?.slug ?? '', sizes: untouched ? startSizes(run).map((label) => ({ label, stock: 0 })) : x.sizes }
    })
  const addSize = () => {
    const label = newSize.trim()
    if (!label) return
    if (!f.sizes.some((s) => s.label.toLowerCase() === label.toLowerCase())) set('sizes', [...f.sizes, { label, stock: 0 }])
    setNewSize('')
  }
  const preview = { ...f, _id: 'preview' } as Product

  return (
    <form onSubmit={submit} className="grid gap-6 p-6 md:grid-cols-[1fr_200px]" noValidate>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="pn" error={errors.name} className="sm:col-span-2">
            <input
              id="pn"
              value={f.name}
              onChange={(e) => {
                const name = e.target.value
                setF((x) => ({ ...x, name, slug: product ? x.slug : name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') }))
              }}
              className={inputCls}
              aria-invalid={!!errors.name}
            />
          </Field>
          <Field label="URL name" htmlFor="ps" error={errors.slug} hint={`dera.ng/product/${f.slug || 'your-product'}`} className="sm:col-span-2">
            <input id="ps" value={f.slug} onChange={(e) => set('slug', e.target.value)} className={inputCls} aria-invalid={!!errors.slug} />
          </Field>
          <Field label="Description" htmlFor="pd" error={errors.description} className="sm:col-span-2">
            <textarea id="pd" rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} className={inputCls} aria-invalid={!!errors.description} />
          </Field>
          <Field label="Section" htmlFor="psec" hint={adding === 'section' ? undefined : 'Where it sits in the store menu'}>
            <select
              id="psec"
              value={adding === 'section' ? '__new' : f.category}
              onChange={(e) => (e.target.value === '__new' ? setAdding('section') : (setAdding(null), changeSection(e.target.value)))}
              className={inputCls}
            >
              {!section && f.category && <option value={f.category}>{f.category}</option>}
              {taxonomy.sections.map((s) => (
                <option key={s.slug} value={s.slug}>{s.label}</option>
              ))}
              {isAdmin && <option value="__new">＋ Add a new section…</option>}
            </select>
          </Field>
          <Field label="Type" htmlFor="pt" error={errors.type} hint={adding === 'type' ? undefined : 'Used for the shop filters'}>
            <select
              id="pt"
              value={adding === 'type' ? '__new' : f.type}
              onChange={(e) => (e.target.value === '__new' ? setAdding('type') : (setAdding(null), set('type', e.target.value)))}
              className={inputCls}
              aria-invalid={!!errors.type}
            >
              {!f.type && <option value="">Choose a type</option>}
              {f.type && !sectionTypes.some((x) => x.slug === f.type) && <option value={f.type}>{f.type}</option>}
              {sectionTypes.map((t) => (
                <option key={t.slug} value={t.slug}>{t.label}</option>
              ))}
              {isAdmin && <option value="__new">＋ Add a new type…</option>}
            </select>
          </Field>
          {adding === 'section' && (
            <div className="sm:col-span-2">
              <AddSection onCancel={() => setAdding(null)} onAdded={(s) => (setF((x) => ({ ...x, category: s.slug, type: '', sizes: x.sizes.every((z) => z.stock === 0) ? startSizes(s.sizes).map((label) => ({ label, stock: 0 })) : x.sizes })), setAdding('type'))} />
            </div>
          )}
          {adding === 'type' && (
            <div className="sm:col-span-2">
              <AddType section={f.category} onCancel={() => setAdding(null)} onAdded={(t) => (setAdding(null), set('type', t.slug))} />
            </div>
          )}
          <Field label="Price (₦)" htmlFor="pp" error={errors.price}>
            <input id="pp" inputMode="numeric" value={f.price || ''} onChange={(e) => set('price', Number(e.target.value.replace(/\D/g, '')))} className={`${inputCls} tabular`} aria-invalid={!!errors.price} />
          </Field>
          {isAdmin && (
          <Field
            label="Cost price (₦)"
            htmlFor="pcost"
            hint={f.costPrice && f.price ? `${Math.round(((f.price - f.costPrice) / f.price) * 100)}% margin, ${money(f.price - f.costPrice)} per piece` : 'What one piece costs you to make. Used for profit.'}
          >
            <input id="pcost" inputMode="numeric" value={f.costPrice || ''} onChange={(e) => set('costPrice', Number(e.target.value.replace(/\D/g, '')))} className={`${inputCls} tabular`} placeholder="0" />
          </Field>
          )}
          <Field label="Badge" htmlFor="pb" error={errors.badge} hint="Optional label on the product photo. Pick one or type your own.">
            <input id="pb" list="badge-options" value={f.badge ?? ''} maxLength={24} onChange={(e) => set('badge', e.target.value || null)} placeholder="None" className={inputCls} />
            <datalist id="badge-options">
              {BADGES.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold">Colours and photos</legend>
          <div className="space-y-3">
            {f.colours.map((c, i) => (
              <Card key={i} className="space-y-3 p-3">
                <div className="flex items-center gap-2">
                  <input type="color" value={c.hex} onChange={(e) => set('colours', f.colours.map((x, k) => (k === i ? { ...x, hex: e.target.value } : x)))} className="size-10 shrink-0 cursor-pointer rounded-lg border border-ink/15 bg-transparent" aria-label="Colour swatch" />
                  <input value={c.name} onChange={(e) => set('colours', f.colours.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} placeholder="Colour name, like Stone" className={inputCls} aria-label="Colour name" />
                  {f.colours.length > 1 && (
                    <button type="button" onClick={() => set('colours', f.colours.filter((_, k) => k !== i))} className="grid size-10 shrink-0 place-items-center rounded-lg text-ink/50 hover:bg-ink/5" aria-label={`Remove ${c.name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <ImageField images={c.images} onChange={(images) => set('colours', f.colours.map((x, k) => (k === i ? { ...x, images } : x)))} />
              </Card>
            ))}
          </div>
          {errors.colours && <p className="mt-1 text-[12px] text-[#b42318]">{errors.colours}</p>}
          <Button type="button" variant="ghost" className="mt-3" onClick={() => set('colours', [...f.colours, { name: '', hex: '#b9aa96', images: [] }])}>
            <Plus className="size-4" /> Add colour
          </Button>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold">Sizes and stock</legend>
          <div className="flex flex-wrap gap-2">
            {sizeSet.map((label) => {
              const s = f.sizes.find((x) => x.label === label)
              return (
                <div key={label} className={`w-[84px] rounded-xl border p-2 ${s ? 'border-espresso/40 bg-white/60' : 'border-dashed border-ink/20'}`}>
                  <label className="flex items-center justify-between text-[13px] font-semibold">
                    {label}
                    <input
                      type="checkbox"
                      checked={!!s}
                      onChange={() => set('sizes', s ? f.sizes.filter((x) => x.label !== label) : sizeSet.filter((l) => l === label || f.sizes.some((x) => x.label === l)).map((l) => f.sizes.find((x) => x.label === l) ?? { label: l, stock: 0 }))}
                      className="accent-espresso"
                      aria-label={`Sell size ${label}`}
                    />
                  </label>
                  {s && (
                    <input
                      inputMode="numeric"
                      value={s.stock}
                      onChange={(e) => set('sizes', f.sizes.map((x) => (x.label === label ? { ...x, stock: Number(e.target.value.replace(/\D/g, '')) || 0 } : x)))}
                      className={`tabular mt-1.5 w-full rounded-lg border border-ink/15 bg-cream px-2 py-1 text-[14px] ${s.stock <= 3 ? 'text-[#b54708]' : ''}`}
                      aria-label={`Stock for ${label}`}
                    />
                  )}
                </div>
              )
            })}
          </div>
          <div className="mt-3 flex max-w-sm gap-2">
            <label htmlFor="new-size" className="sr-only">Add another size</label>
            <input
              id="new-size"
              value={newSize}
              maxLength={12}
              onChange={(e) => setNewSize(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSize())}
              placeholder="Another size, like 3XL or One size"
              className={inputCls}
            />
            <Button type="button" variant="ghost" onClick={addSize}>
              <Plus className="size-4" /> Add
            </Button>
          </div>
          <p className="mt-1.5 text-[12px] text-ink/55">Untick a size you don't sell. To change the usual sizes for {section?.label ?? 'this section'}, use Sections and types on the Products page.</p>
          {errors.sizes && <p className="mt-1 text-[12px] text-[#b42318]">{errors.sizes}</p>}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fit note" htmlFor="pf">
            <input id="pf" value={f.fit ?? ''} onChange={(e) => set('fit', e.target.value)} placeholder="Oversized. Size down for a regular fit." className={inputCls} />
          </Field>
          <Field label="Care" htmlFor="pca">
            <input id="pca" value={f.care ?? ''} onChange={(e) => set('care', e.target.value)} placeholder="Machine wash cold, inside out." className={inputCls} />
          </Field>
        </div>

        <div className="flex flex-wrap gap-6">
          <Toggle checked={f.active !== false} onChange={(v) => set('active', v)} label="Visible in the store" />
          <Toggle checked={!!f.featured} onChange={(v) => set('featured', v)} label="Show in New arrivals" />
        </div>

        {errors.form && <p className="rounded-xl bg-[#b42318]/5 px-4 py-3 text-[14px] text-[#b42318]">{errors.form}</p>}
        <div className="flex flex-wrap items-center gap-3 border-t border-ink/10 pt-5">
          <Button disabled={save.isPending} className="px-6 py-3">{save.isPending ? 'Saving…' : product ? 'Save changes' : 'Add product'}</Button>
          <Button type="button" variant="quiet" onClick={onDone}>Cancel</Button>
          {product && product.active !== false && (
            <span className="ml-auto">
              {archive ? (
                <span className="flex items-center gap-2 text-[13px]">
                  Hide from the store? Past orders keep it.
                  <Button type="button" variant="danger" onClick={() => doArchive.mutate()}>Archive</Button>
                  <Button type="button" variant="quiet" onClick={() => setArchive(false)}>Keep</Button>
                </span>
              ) : (
                <Button type="button" variant="quiet" onClick={() => setArchive(true)}>Archive product</Button>
              )}
            </span>
          )}
        </div>
      </div>
      <div className="order-first md:order-none">
        <p className="mb-2 text-[13px] font-semibold">Preview</p>
        <div className="aspect-[4/5] overflow-hidden rounded-xl">
          <ProductImage product={preview} />
        </div>
        <p className="mt-2 text-[14px] font-semibold">{f.name || 'Product name'}</p>
        <p className="tabular text-[13px] text-ink/60">{f.price ? money(f.price) : '₦0'}</p>
      </div>
    </form>
  )
}

export default function Products() {
  const { data: products, isLoading } = useQuery({ queryKey: ['admin', 'products'], queryFn: adminApi.products })
  const taxonomy = useTaxonomy()
  const isAdmin = useStaffAuth((a) => a.user?.role === 'admin')
  const [manage, setManage] = useState(false)
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [show, setShow] = useState<'active' | 'archived'>('active')
  const editSlug = params.get('edit')
  const editing = editSlug === 'new' ? null : products?.find((p) => p.slug === editSlug || p._id === editSlug)
  const close = () =>
    setParams((p) => {
      p.delete('edit')
      return p
    })

  const list = (products ?? []).filter((p) => (show === 'active' ? p.active !== false : p.active === false) && (!q || p.name.toLowerCase().includes(q.toLowerCase())))

  return (
    <div className="space-y-6">
      <PageHead
        title="Products"
        body="Prices, stock per size, colours and photos. Changes show in the store within a minute."
        actions={
          <>
            {isAdmin && (
              <Button variant="ghost" onClick={() => setManage(true)}>
                <Shapes className="size-4" /> Sections and types
              </Button>
            )}
            <Button onClick={() => setParams({ edit: 'new' })}>
              <Plus className="size-4" /> Add product
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(['active', 'archived'] as const).map((s) => (
            <button key={s} onClick={() => setShow(s)} className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${show === s ? 'bg-espresso text-cream' : 'text-ink/65 hover:bg-ink/5'}`}>
              {s === 'active' ? 'In the store' : 'Archived'}
            </button>
          ))}
        </div>
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search products</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className={`${inputCls} pl-10`} />
        </label>
      </div>
      <Card className="overflow-hidden">
        {isLoading ? (
          <p className="p-6 text-ink/50">Loading products…</p>
        ) : !list.length ? (
          <Empty title={show === 'active' ? 'No products yet' : 'Nothing archived'} body={show === 'active' ? 'Add your first piece to start selling.' : 'Archived products stay out of the store but keep their order history.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[14px]">
              <thead>
                <tr className="border-b border-ink/10 text-left text-[12px] text-ink/55">
                  <th className="px-5 py-3 font-semibold">Product</th>
                  <th className="px-3 py-3 font-semibold">Section</th>
                  <th className="px-3 py-3 font-semibold">Colours</th>
                  <th className="px-3 py-3 font-semibold">Stock by size</th>
                  <th className="px-5 py-3 text-right font-semibold">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[0.07]">
                {list.map((p) => (
                  <tr key={p._id} onClick={() => setParams({ edit: p.slug })} className="cursor-pointer hover:bg-ink/[0.025]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="size-12 shrink-0 overflow-hidden rounded-lg">
                          <ProductImage product={p} />
                        </span>
                        <span>
                          <button className="font-semibold hover:underline">{p.name}</button>
                          {p.badge && <span className="ml-2 rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-semibold">{p.badge}</span>}
                          <span className="block text-[12px] text-ink/50">{stockOf(p)} in stock</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-ink/70">{sectionLabel(taxonomy, p.category)}, {typeLabel(taxonomy, p.type)}</td>
                    <td className="px-3 py-3">
                      <span className="flex gap-1">
                        {p.colours.map((c) => (
                          <span key={c.name} title={c.name} className="size-4 rounded-full" style={{ background: c.hex, boxShadow: 'inset 0 0 0 1px rgba(31,22,17,0.15)' }} />
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex flex-wrap gap-1">
                        {p.sizes.map((s) => (
                          <span key={s.label} className={`tabular rounded-md px-1.5 py-0.5 text-[12px] ${s.stock === 0 ? 'bg-[#b42318]/10 text-[#b42318]' : s.stock <= 3 ? 'bg-[#f5e3c4] text-[#7a4a12]' : 'bg-ink/[0.05] text-ink/70'}`}>
                            {s.label} {s.stock}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="tabular px-5 py-3 text-right font-medium">{money(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Drawer open={manage} onClose={() => setManage(false)} title="Sections and types" wide>
        {manage && <ManageTaxonomy onDone={() => setManage(false)} />}
      </Drawer>
      <Drawer open={!!editSlug && (editSlug === 'new' || !!editing)} onClose={close} title={editing ? `Edit ${editing.name}` : 'Add product'} wide>
        {(editSlug === 'new' || editing) && <Editor key={editSlug} product={editing ?? null} onDone={close} />}
      </Drawer>
    </div>
  )
}
