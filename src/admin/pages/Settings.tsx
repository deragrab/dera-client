import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { salePrice } from '../../lib/sale'
import { useTaxonomy } from '../../lib/taxonomy'
import { adminApi, type StoreSettings } from '../api'
import { Button, Card, Field, inputCls, money, PageHead, Toggle } from '../ui'

/** Store-wide switches: a sale, the top-bar announcement and free Lagos delivery. */
export default function Settings() {
  const qc = useQueryClient()
  const taxonomy = useTaxonomy()
  const { data } = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.settings })
  const [s, setS] = useState<StoreSettings | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (data && !s) setS(data)
  }, [data, s])

  const save = useMutation({
    mutationFn: () => adminApi.saveSettings(s!.sale.enabled || s!.sale.percent >= 1 ? s! : { ...s!, sale: { ...s!.sale, percent: 20 } }),
    onSuccess: (next) => {
      setS(next)
      setSaved(true)
      qc.setQueryData(['admin', 'settings'], next)
      void qc.invalidateQueries({ queryKey: ['meta'] }) // the store's top bar, bag and checkout
    },
  })

  if (!s) return <p className="py-20 text-center text-ink/50">Loading settings…</p>
  const set = (fn: (x: StoreSettings) => StoreSettings) => (setSaved(false), setS(fn(s)))
  const suggested = `Free Lagos delivery over ${money(s.freeDelivery.over)}. Shipping worldwide.`
  const sale = s.sale
  const setSale = (patch: Partial<StoreSettings['sale']>) => set((x) => ({ ...x, sale: { ...x.sale, ...patch } }))
  const scope = sale.sections.length === 0 ? 'everything' : sale.sections.map((slug) => taxonomy.sections.find((t) => t.slug === slug)?.label ?? slug).join(', ').toLowerCase()
  const saleLine = `${sale.name.trim() || 'Sale'}: ${sale.percent}% off ${scope}${sale.endsAt ? ` until ${new Date(sale.endsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}.`
  const example = 45000

  return (
    <div className="max-w-[760px] space-y-6">
      <PageHead title="Settings" body="Store-wide switches. Changes show in the store straight away." />

      <Card className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h2 className="text-[17px] font-semibold">Sale</h2>
            <p className="mt-1 text-[14px] text-ink/60">Takes a percentage off every price. The store shows the old price struck through next to the new one, and checkout charges the sale price.</p>
          </div>
          <Toggle checked={sale.enabled} onChange={(v) => setSale({ enabled: v })} label={sale.enabled ? 'On' : 'Off'} />
        </div>
        {sale.enabled && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Name" htmlFor="sname" hint="Shown on product pages and in the bag.">
                <input id="sname" value={sale.name} maxLength={30} placeholder="Black Friday" onChange={(e) => setSale({ name: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Discount (%)" htmlFor="spct" hint="1 to 90. Prices round to the nearest ₦100.">
                <div className="flex items-center gap-2">
                  <input
                    id="spct"
                    inputMode="numeric"
                    value={sale.percent || ''}
                    onChange={(e) => setSale({ percent: Math.min(90, Number(e.target.value.replace(/\D/g, '')) || 0) })}
                    className={`${inputCls} tabular w-20`}
                  />
                  {[10, 20, 30, 50].map((n) => (
                    <button key={n} type="button" onClick={() => setSale({ percent: n })} aria-pressed={sale.percent === n} className={`tabular rounded-full px-3 py-1.5 text-[13px] font-semibold ${sale.percent === n ? 'bg-espresso text-cream' : 'bg-ink/5 hover:bg-ink/10'}`}>
                      {n}%
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <fieldset>
              <legend className="text-[14px] font-semibold">Applies to</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => setSale({ sections: [] })} aria-pressed={sale.sections.length === 0} className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold ${sale.sections.length === 0 ? 'bg-espresso text-cream' : 'bg-ink/5 hover:bg-ink/10'}`}>
                  Everything
                </button>
                {taxonomy.sections.map((t) => {
                  const on = sale.sections.includes(t.slug)
                  return (
                    <button key={t.slug} type="button" aria-pressed={on} onClick={() => setSale({ sections: on ? sale.sections.filter((x) => x !== t.slug) : [...sale.sections, t.slug] })} className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold ${on ? 'bg-espresso text-cream' : 'bg-ink/5 hover:bg-ink/10'}`}>
                      {t.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <Field label="Ends (optional)" htmlFor="send" hint="The sale switches itself off at this time. Leave empty to run it until you switch it off.">
              <div className="flex flex-wrap items-center gap-3">
                <input id="send" type="datetime-local" value={toLocalInput(sale.endsAt)} onChange={(e) => setSale({ endsAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className={`${inputCls} max-w-[260px]`} />
                {sale.endsAt && (
                  <button type="button" onClick={() => setSale({ endsAt: null })} className="text-[13px] font-semibold underline underline-offset-4">
                    Clear
                  </button>
                )}
              </div>
            </Field>

            <div className="rounded-xl bg-ink/[0.03] px-4 py-3 text-[14px]" aria-label="Preview">
              <span className="text-ink/60">A {money(example)} piece shows as </span>
              <span className="tabular font-semibold text-sale">{money(salePrice(example, undefined, { ...sale, sections: [] }))}</span>{' '}
              <s className="tabular text-ink/45">{money(example)}</s>
            </div>
            {s.announcement.text !== saleLine && (
              <button type="button" onClick={() => set((x) => ({ ...x, announcement: { enabled: true, text: saleLine } }))} className="text-[13px] font-semibold underline underline-offset-4">
                Announce it in the top bar: "{saleLine}"
              </button>
            )}
          </>
        )}
        {!sale.enabled && s.announcement.enabled && /\b(sale|% off)\b/i.test(s.announcement.text) && (
          <p className="rounded-xl bg-[#f5e3c4] px-4 py-3 text-[14px] text-[#7a4a12]">Your announcement still mentions a sale. Change the message or switch it off so customers aren't misled.</p>
        )}
      </Card>

      <Card className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h2 className="text-[17px] font-semibold">Announcement bar</h2>
            <p className="mt-1 text-[14px] text-ink/60">The short message in the thin bar at the top of every page.</p>
          </div>
          <Toggle checked={s.announcement.enabled} onChange={(v) => set((x) => ({ ...x, announcement: { ...x.announcement, enabled: v } }))} label={s.announcement.enabled ? 'On' : 'Off'} />
        </div>
        {s.announcement.enabled && (
          <>
            <Field label="Message" htmlFor="ann" hint={`${s.announcement.text.length}/120. Track an order and the currency picker stay in the bar either way.`}>
              <input id="ann" value={s.announcement.text} maxLength={120} onChange={(e) => set((x) => ({ ...x, announcement: { ...x.announcement, text: e.target.value } }))} className={inputCls} />
            </Field>
            <div className="rounded-xl bg-espresso-deep px-4 py-2.5 text-[13px] text-cream/85" aria-label="Preview">
              {s.announcement.text || 'Your message'}
            </div>
            {s.announcement.text !== suggested && s.freeDelivery.enabled && (
              <button type="button" onClick={() => set((x) => ({ ...x, announcement: { ...x.announcement, text: suggested } }))} className="text-[13px] font-semibold underline underline-offset-4">
                Use "{suggested}"
              </button>
            )}
          </>
        )}
      </Card>

      <Card className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h2 className="text-[17px] font-semibold">Free Lagos delivery</h2>
            <p className="mt-1 text-[14px] text-ink/60">Lagos orders over an amount get free delivery. The bag, product pages and checkout follow this.</p>
          </div>
          <Toggle checked={s.freeDelivery.enabled} onChange={(v) => set((x) => ({ ...x, freeDelivery: { ...x.freeDelivery, enabled: v } }))} label={s.freeDelivery.enabled ? 'On' : 'Off'} />
        </div>
        {s.freeDelivery.enabled && (
          <Field label="Free on orders over (₦)" htmlFor="fd" hint="Before delivery, after any discounts.">
            <input
              id="fd"
              inputMode="numeric"
              value={s.freeDelivery.over ? s.freeDelivery.over.toLocaleString('en-NG') : ''}
              onChange={(e) => set((x) => ({ ...x, freeDelivery: { ...x.freeDelivery, over: Number(e.target.value.replace(/\D/g, '')) || 0 } }))}
              className={`${inputCls} tabular max-w-[240px]`}
            />
          </Field>
        )}
        {!s.freeDelivery.enabled && s.announcement.enabled && /free/i.test(s.announcement.text) && (
          <p className="rounded-xl bg-[#f5e3c4] px-4 py-3 text-[14px] text-[#7a4a12]">Your announcement still mentions free delivery. Change the message or switch it off so customers aren't misled.</p>
        )}
      </Card>

      {save.error && <p className="rounded-xl bg-[#b42318]/5 px-4 py-3 text-[14px] text-[#b42318]">{(save.error as Error).message}</p>}
      {saved && <p className="rounded-xl bg-palm/10 px-4 py-3 text-[14px] text-palm">Saved. The store is updated.</p>}
      <Button onClick={() => save.mutate()} disabled={save.isPending} className="px-6 py-3">
        {save.isPending ? 'Saving…' : 'Save settings'}
      </Button>
    </div>
  )
}

/** ISO time → the value a datetime-local input wants, in the admin's own timezone. */
function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
