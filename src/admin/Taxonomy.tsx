import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { SHAPES, slugify, useTaxonomy } from '../lib/taxonomy'
import type { Garment, PieceType, Section, Taxonomy } from '../lib/types'
import { adminApi } from './api'
import { Button, Card, Field, inputCls } from './ui'

/** A slug that isn't taken yet: "caps", "caps-2"… */
const freeSlug = (label: string, taken: string[]) => {
  const base = slugify(label) || 'new'
  let s = base
  for (let i = 2; taken.includes(s); i++) s = `${base}-${i}`
  return s
}
const parseSizes = (text: string) => [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))]

/** Saves the taxonomy and refreshes every menu, filter and form that uses it. */
export function useSaveTaxonomy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: adminApi.saveTaxonomy,
    onSuccess: (t) => {
      qc.setQueryData(['taxonomy'], (old: Taxonomy | undefined) => ({ ...old, ...t }))
      void qc.invalidateQueries({ queryKey: ['taxonomy'] })
    },
  })
}

/* ── Inline "add a section" (inside the product form) ─────────── */
export function AddSection({ onAdded, onCancel }: { onAdded: (s: Section) => void; onCancel: () => void }) {
  const t = useTaxonomy()
  const save = useSaveTaxonomy()
  const [label, setLabel] = useState('')
  const [sizes, setSizes] = useState('S, M, L, XL')
  const [error, setError] = useState('')
  const add = () => {
    if (label.trim().length < 2) return setError('Give the section a name, like Outerwear or Accessories.')
    if (!parseSizes(sizes).length) return setError('Add at least one size. For bags or caps, use One size.')
    const section: Section = { slug: freeSlug(label, t.sections.map((s) => s.slug)), label: label.trim(), blurb: '', sizes: parseSizes(sizes) }
    save.mutate({ ...t, sections: [...t.sections, section] }, { onSuccess: () => onAdded(section), onError: (e) => setError((e as Error).message) })
  }
  return (
    <Card className="space-y-3 p-4">
      <p className="text-[13px] font-semibold">New section</p>
      <Field label="Name" htmlFor="ns-label" hint="Shown in the store menu and as its own shop page.">
        <input id="ns-label" autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Outerwear" className={inputCls} />
      </Field>
      <Field label="Sizes" htmlFor="ns-sizes" hint="Separate with commas. For example: S, M, L, XL or One size.">
        <input id="ns-sizes" value={sizes} onChange={(e) => setSizes(e.target.value)} className={inputCls} />
      </Field>
      {error && <p className="text-[12px] font-medium text-[#b42318]">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={add} disabled={save.isPending}>{save.isPending ? 'Adding…' : 'Add section'}</Button>
        <Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button>
      </div>
    </Card>
  )
}

/* ── Inline "add a type" (inside the product form) ────────────── */
export function AddType({ section, onAdded, onCancel }: { section: string; onAdded: (t: PieceType) => void; onCancel: () => void }) {
  const t = useTaxonomy()
  const save = useSaveTaxonomy()
  const [label, setLabel] = useState('')
  const [shape, setShape] = useState<Garment>(t.types.find((x) => x.section === section)?.shape ?? 'tee')
  const [error, setError] = useState('')
  const sectionName = t.sections.find((s) => s.slug === section)?.label ?? section
  const add = () => {
    if (label.trim().length < 2) return setError('Give the type a name, like Polos or Caps.')
    const type: PieceType = { slug: freeSlug(label, t.types.map((x) => x.slug)), label: label.trim(), section, shape }
    save.mutate({ ...t, types: [...t.types, type] }, { onSuccess: () => onAdded(type), onError: (e) => setError((e as Error).message) })
  }
  return (
    <Card className="space-y-3 p-4">
      <p className="text-[13px] font-semibold">New type in {sectionName}</p>
      <Field label="Name" htmlFor="nt-label" hint="Use the plural, as it appears in the shop filter: Polos, Caps, Bomber jackets.">
        <input id="nt-label" autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Polos" className={inputCls} />
      </Field>
      <Field label="Placeholder drawing" htmlFor="nt-shape" hint="Shown until you upload photos.">
        <select id="nt-shape" value={shape} onChange={(e) => setShape(e.target.value as Garment)} className={inputCls}>
          {SHAPES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </Field>
      {error && <p className="text-[12px] font-medium text-[#b42318]">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={add} disabled={save.isPending}>{save.isPending ? 'Adding…' : 'Add type'}</Button>
        <Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button>
      </div>
    </Card>
  )
}

/* ── Manage everything (drawer on the Products page) ──────────── */
export function ManageTaxonomy({ onDone }: { onDone: () => void }) {
  const current = useTaxonomy()
  const save = useSaveTaxonomy()
  const [sections, setSections] = useState(() => current.sections.map((s) => ({ ...s, sizesText: s.sizes.join(', ') })))
  const [types, setTypes] = useState(() => current.types.map((x) => ({ ...x })))
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const setSection = (i: number, patch: Partial<(typeof sections)[number]>) => setSections((l) => l.map((s, k) => (k === i ? { ...s, ...patch } : s)))
  const setType = (slug: string, patch: Partial<PieceType>) => setTypes((l) => l.map((x) => (x.slug === slug ? { ...x, ...patch } : x)))

  const submit = () => {
    setError('')
    setSaved(false)
    const bad = sections.find((s) => s.label.trim().length < 2) ?? types.find((x) => x.label.trim().length < 2)
    if (bad) return setError('Every section and type needs a name.')
    const noSizes = sections.find((s) => !parseSizes(s.sizesText).length)
    if (noSizes) return setError(`Give ${noSizes.label} at least one size.`)
    // New sections and types get their URL name from the name typed, not the "new-section" placeholder.
    // Existing ones keep theirs, so links and products don't break when you rename.
    const rename = new Map<string, string>()
    const takenS: string[] = sections.filter((s) => current.sections.some((c) => c.slug === s.slug)).map((s) => s.slug)
    for (const s of sections)
      if (!current.sections.some((c) => c.slug === s.slug)) {
        const slug = freeSlug(s.label, takenS)
        takenS.push(slug)
        rename.set(s.slug, slug)
      }
    const takenT: string[] = types.filter((x) => current.types.some((c) => c.slug === x.slug)).map((x) => x.slug)
    const nextTypes = types.map((x) => {
      let slug = x.slug
      if (!current.types.some((c) => c.slug === x.slug)) {
        slug = freeSlug(x.label, takenT)
        takenT.push(slug)
      }
      return { ...x, slug, label: x.label.trim(), section: rename.get(x.section) ?? x.section }
    })
    save.mutate(
      {
        sections: sections.map(({ sizesText, ...s }) => ({ ...s, slug: rename.get(s.slug) ?? s.slug, label: s.label.trim(), blurb: s.blurb.trim(), sizes: parseSizes(sizesText) })),
        types: nextTypes,
      },
      {
        onSuccess: (t) => {
          setSaved(true)
          setSections(t.sections.map((x) => ({ ...x, sizesText: x.sizes.join(', ') })))
          setTypes(t.types.map((x) => ({ ...x })))
        },
        onError: (e) => setError((e as Error).message),
      },
    )
  }

  return (
    <div className="space-y-6 p-6">
      <p className="text-[14px] text-ink/65">
        Sections are the main areas of the store, like Tops or Outerwear. Each gets a menu link and its own shop page. Types sit inside a section and become the shop filters. A section or type that products still use can't be removed.
      </p>

      {sections.map((s, i) => {
        const its = types.filter((x) => x.section === s.slug)
        return (
          <Card key={s.slug} className="space-y-4 p-4">
            <div className="flex items-start gap-3">
              <div className="grid flex-1 gap-3 sm:grid-cols-2">
                <Field label="Section" htmlFor={`s-${s.slug}`}>
                  <input id={`s-${s.slug}`} value={s.label} onChange={(e) => setSection(i, { label: e.target.value })} className={inputCls} />
                </Field>
                <Field label="Sizes" htmlFor={`sz-${s.slug}`} hint="Separate with commas">
                  <input id={`sz-${s.slug}`} value={s.sizesText} onChange={(e) => setSection(i, { sizesText: e.target.value })} className={inputCls} />
                </Field>
                <Field label="Shop page intro" htmlFor={`b-${s.slug}`} className="sm:col-span-2">
                  <input id={`b-${s.slug}`} value={s.blurb} maxLength={160} onChange={(e) => setSection(i, { blurb: e.target.value })} placeholder="One line about this section" className={inputCls} />
                </Field>
              </div>
              {sections.length > 1 && (
                <button
                  type="button"
                  onClick={() => (setSections((l) => l.filter((_, k) => k !== i)), setTypes((l) => l.filter((x) => x.section !== s.slug)))}
                  className="mt-6 grid size-10 shrink-0 place-items-center rounded-lg text-ink/50 hover:bg-ink/5 hover:text-[#b42318]"
                  aria-label={`Remove the ${s.label} section`}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Types in {s.label || 'this section'}</p>
              <ul className="space-y-2">
                {its.map((x) => (
                  <li key={x.slug} className="flex items-center gap-2">
                    <input value={x.label} onChange={(e) => setType(x.slug, { label: e.target.value })} className={inputCls} aria-label="Type name" />
                    <select value={x.shape} onChange={(e) => setType(x.slug, { shape: e.target.value as Garment })} className={`${inputCls} max-w-[46%]`} aria-label={`Placeholder drawing for ${x.label}`}>
                      {SHAPES.map((sh) => (
                        <option key={sh.value} value={sh.value}>Drawing: {sh.label}</option>
                      ))}
                    </select>
                    <button type="button" onClick={() => setTypes((l) => l.filter((y) => y.slug !== x.slug))} className="grid size-10 shrink-0 place-items-center rounded-lg text-ink/50 hover:bg-ink/5 hover:text-[#b42318]" aria-label={`Remove ${x.label}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="quiet"
                className="mt-2"
                onClick={() => setTypes((l) => [...l, { slug: freeSlug('new type', l.map((y) => y.slug)), label: '', section: s.slug, shape: its[0]?.shape ?? 'tee' }])}
              >
                <Plus className="size-4" /> Add a type
              </Button>
            </div>
          </Card>
        )
      })}

      <Button type="button" variant="ghost" onClick={() => setSections((l) => [...l, { slug: freeSlug('new section', l.map((s) => s.slug)), label: '', blurb: '', sizes: [], sizesText: 'S, M, L, XL' }])}>
        <Plus className="size-4" /> Add a section
      </Button>

      {error && <p className="rounded-xl bg-[#b42318]/5 px-4 py-3 text-[14px] text-[#b42318]">{error}</p>}
      {saved && <p className="rounded-xl bg-palm/10 px-4 py-3 text-[14px] text-palm">Saved. The store menu and filters are updated.</p>}
      <div className="flex gap-2 border-t border-ink/10 pt-5">
        <Button type="button" onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save sections and types'}</Button>
        <Button type="button" variant="quiet" onClick={onDone}>Close</Button>
      </div>
    </div>
  )
}
