import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { DEFAULT_TAXONOMY } from './taxonomy-defaults'
import type { Garment, Product, Taxonomy } from './types'

export { DEFAULT_TAXONOMY }

export const SHAPES: { value: Garment; label: string }[] = [
  { value: 'tee', label: 'T-shirt' },
  { value: 'armless', label: 'Sleeveless top' },
  { value: 'hoodie', label: 'Hoodie or jacket' },
  { value: 'cargo', label: 'Cargo trousers' },
  { value: 'jogger', label: 'Joggers' },
  { value: 'pants', label: 'Straight trousers' },
  { value: 'jorts', label: 'Shorts' },
]

/** Sections, types and colours for menus, filters and forms. Always returns something (defaults first). */
export function useTaxonomy(): Taxonomy {
  const { data } = useQuery({ queryKey: ['taxonomy'], queryFn: api.taxonomy, staleTime: 5 * 60_000 })
  return data ?? DEFAULT_TAXONOMY
}

/** "tops" → "Tops". Falls back to a tidy version of the slug. */
export const sectionLabel = (t: Taxonomy, slug: string) => t.sections.find((s) => s.slug === slug)?.label ?? slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
export const typeLabel = (t: Taxonomy, slug: string) => t.types.find((s) => s.slug === slug)?.label ?? slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())

/** Which drawing to use for a product without photos. */
export const shapeOf = (t: Taxonomy, p: Pick<Product, 'type'>): Garment => t.types.find((x) => x.slug === p.type)?.shape ?? (SHAPES.some((s) => s.value === p.type) ? (p.type as Garment) : 'tee')

/** Every size across sections, in section order, without repeats (for the size filter). */
export const allSizes = (t: Taxonomy) => [...new Set(t.sections.flatMap((s) => s.sizes))]

/** Turns a label into a URL-safe slug: "Outer wear" → "outer-wear". */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40)
