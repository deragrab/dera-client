import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { api } from './api'
import { priceInfo, type Sale } from './sale'
import { useCurrency } from './stores'
import type { Product } from './types'

export function useMeta() {
  const setRates = useCurrency((s) => s.setRates)
  const q = useQuery({ queryKey: ['meta'], queryFn: api.meta, staleTime: 10 * 60_000 })
  useEffect(() => {
    if (q.data) setRates(q.data.currencies, q.data.fx)
  }, [q.data, setRates])
  return q.data
}

/** The running sale, or null. Hides itself once the end time passes, without a refetch. */
export function useSale(): Sale | null {
  const sale = useMeta()?.sale ?? null
  if (sale?.endsAt && new Date(sale.endsAt).getTime() <= Date.now()) return null
  return sale
}

export function usePrice(p: Pick<Product, 'price' | 'category' | 'compareAtPrice'>) {
  return priceInfo(p, useSale())
}

export function whatsappLink(number: string, text: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}

export function useWhatsApp() {
  const meta = useMeta()
  const number = meta?.whatsappNumber ?? '2348000000000'
  return (text: string) => whatsappLink(number, text)
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} | Dera` : 'Dera, made in Lagos'
  }, [title])
}
