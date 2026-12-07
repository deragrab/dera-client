import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MailCheck, MailX, MessageCircle, Search } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { whatsappLink } from '../../lib/hooks'
import type { OrderStatus } from '../../lib/types'
import { adminApi, emailsFor, type AdminOrder } from '../api'
import { ago, Button, Card, dateTime, Drawer, Empty, Field, inputCls, money, PageHead, STATUS, StatusPill } from '../ui'

const TABS: (OrderStatus | 'all')[] = ['all', 'paid', 'packed', 'dispatched', 'out_for_delivery', 'delivered', 'cancelled']
const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; needs?: 'rider' | 'tracking' }>> = {
  paid: { to: 'packed', label: 'Mark as packed' },
  packed: { to: 'dispatched', label: 'Hand to courier', needs: 'tracking' },
  dispatched: { to: 'out_for_delivery', label: 'Out for delivery', needs: 'rider' },
  out_for_delivery: { to: 'delivered', label: 'Mark as delivered' },
}
const HISTORY: Record<OrderStatus, string> = { pending_payment: 'Order created', paid: 'Payment received', packed: 'Packed', dispatched: 'Handed to courier', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' }
const EMAIL_LABEL: Record<string, string> = { order_confirmed: 'Order confirmed, with receipt', packed: 'Ready to collect', dispatched: 'On its way', out_for_delivery: 'Arriving today', delivered: 'Delivered', cancelled: 'Cancelled, refund details' }
const METHOD = { lagos: 'Lagos delivery', nigeria: 'Nigeria delivery', pickup: 'Pick-up', international: 'International (DHL)' }

function OrderDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient()
  const { data: o } = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => adminApi.order(id) })
  const [rider, setRider] = useState('')
  const [tracking, setTracking] = useState('')
  const [courierCost, setCourierCost] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const m = useMutation({
    mutationFn: (body: Parameters<typeof adminApi.setStatus>[1]) => adminApi.setStatus(id, body),
    onSuccess: (order) => {
      qc.setQueryData(['admin', 'order', id], order)
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] })
      setConfirmCancel(false)
    },
  })
  if (!o) return <p className="p-6 text-ink/50">Loading order…</p>
  const next = NEXT[o.status]
  const canCancel = ['paid', 'packed'].includes(o.status)

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="tabular text-[22px] font-semibold">{o.orderNo}</p>
          <p className="text-[14px] text-ink/60">
            {dateTime(o.createdAt)}, {o.source === 'whatsapp' ? 'via WhatsApp' : 'on the website'}
          </p>
        </div>
        <StatusPill status={o.status} />
      </div>

      {next && (
        <Card className="space-y-3 p-4">
          <p className="text-[14px] font-semibold">Next step</p>
          {next.needs === 'rider' && (
            <Field label="Rider name and phone" htmlFor="rider" hint="The customer sees this on their tracking page and in their email.">
              <input id="rider" value={rider} onChange={(e) => setRider(e.target.value)} placeholder="Emeka, 0802 000 1190" className={inputCls} />
            </Field>
          )}
          {next.needs === 'tracking' && o.shipping.method !== 'pickup' && (
            <Field label="Courier tracking link (optional)" htmlFor="trk" hint="Paste the DHL or GIG link for out-of-Lagos and international orders.">
              <input id="trk" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="https://" className={inputCls} />
            </Field>
          )}
          {next.needs === 'tracking' && o.shipping.method !== 'pickup' && (
            <Field label="What the courier charged you (₦)" htmlFor="cc" hint={`${o.shipping.fee ? `The customer paid ${money(o.shipping.fee)} for delivery.` : 'Delivery was free for this customer.'} Used in the profit report.`}>
              <input id="cc" inputMode="numeric" value={courierCost ? Number(courierCost).toLocaleString('en-NG') : ''} onChange={(e) => setCourierCost(e.target.value.replace(/\D/g, ''))} placeholder="2,500" className={`${inputCls} tabular`} />
            </Field>
          )}
          <Button
            disabled={m.isPending || (next.needs === 'rider' && !rider.trim())}
            onClick={() => m.mutate({ status: next.to, rider: rider.trim() || undefined, trackingUrl: tracking.trim() || undefined, courierCost: courierCost ? Number(courierCost) : undefined })}
            className="w-full py-3"
          >
            {m.isPending ? 'Updating…' : next.label}
          </Button>
          <p className="text-[12px] text-ink/55">{emailsFor(next.to, o.shipping.method) ? 'The customer gets an email, and their tracking page updates straight away.' : 'Their tracking page updates straight away. This step sends no email.'}</p>
          {m.isError && <p className="text-[13px] font-medium text-[#b42318]">{(m.error as Error).message}</p>}
        </Card>
      )}

      <section>
        <h3 className="text-[14px] font-semibold">Items</h3>
        <ul className="mt-2 divide-y divide-ink/[0.08] border-y border-ink/[0.08] text-[14px]">
          {o.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-3 py-2.5">
              <span>
                {i.qty} × {i.name}
                <span className="block text-ink/55">{i.colour}, size {i.size}</span>
              </span>
              <span className="tabular">{money(i.unitPrice * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 text-[14px]">
          <div className="flex justify-between text-ink/65"><dt>Subtotal</dt><dd className="tabular">{money(o.subtotal)}</dd></div>
          <div className="flex justify-between text-ink/65"><dt>Delivery</dt><dd className="tabular">{o.shipping.fee ? money(o.shipping.fee) : 'Free'}</dd></div>
          <div className="flex justify-between font-semibold"><dt>Paid</dt><dd className="tabular">{money(o.total)}</dd></div>
          <div className="flex justify-between text-[13px] text-ink/55"><dt>Payment</dt><dd>Paystack, {o.payment.channel ?? 'card'}, ref {o.payment.reference}</dd></div>
        </dl>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-[14px] font-semibold">Customer</h3>
          <p className="mt-1.5 text-[14px]">{o.customer.name}</p>
          <p className="text-[14px] text-ink/65">{o.customer.email}</p>
          <p className="text-[14px] text-ink/65">{o.customer.phone}</p>
          <a href={whatsappLink(o.customer.phone.replace(/^0/, '234').replace(/\D/g, ''), `Hi ${o.customer.name.split(' ')[0]}, this is Dera about order ${o.orderNo}.`)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-palm">
            <MessageCircle className="size-4" /> Message on WhatsApp
          </a>
        </div>
        <div>
          <h3 className="text-[14px] font-semibold">Delivery</h3>
          <p className="mt-1.5 text-[14px]">{METHOD[o.shipping.method]}</p>
          {o.shipping.method !== 'pickup' && (
            <p className="text-[14px] text-ink/65">
              {o.shipping.address}, {o.shipping.city}
              {o.shipping.state ? `, ${o.shipping.state}` : ''}, {o.shipping.country}
            </p>
          )}
          {o.shipping.rider && <p className="text-[14px] text-ink/65">Rider: {o.shipping.rider}</p>}
          {o.shipping.trackingUrl && <a href={o.shipping.trackingUrl} target="_blank" rel="noreferrer" className="text-[13px] font-semibold underline">Courier tracking</a>}
        </div>
      </section>

      <section>
        <h3 className="text-[14px] font-semibold">History</h3>
        <ol className="mt-2 space-y-2 text-[14px]">
          {[...o.events].reverse().map((e, k) => (
            <li key={k} className="flex justify-between gap-3">
              <span>
                {HISTORY[e.status]}
                {e.note && e.note !== HISTORY[e.status] && <span className="text-ink/55">, {e.note}</span>}
              </span>
              <span className="shrink-0 text-ink/55">{dateTime(e.at)}</span>
            </li>
          ))}
        </ol>
      </section>

      {o.emails && o.emails.length > 0 && (
        <section>
          <h3 className="text-[14px] font-semibold">Emails to the customer</h3>
          <ol className="mt-2 space-y-2 text-[14px]">
            {[...o.emails].reverse().map((e, k) => (
              <li key={k} className="flex justify-between gap-3">
                <span className="flex items-center gap-2">
                  {e.ok ? <MailCheck className="size-4 text-palm" aria-label="Sent" /> : <MailX className="size-4 text-[#b42318]" aria-label="Not sent" />}
                  {EMAIL_LABEL[e.type] ?? e.type}
                  {!e.ok && <span className="text-[#b42318]">, not sent</span>}
                </span>
                <span className="shrink-0 text-ink/55">{dateTime(e.at)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[12px] text-ink/50">Sent to {o.customer.email}</p>
        </section>
      )}

      {canCancel && (
        <div className="border-t border-ink/10 pt-5">
          {confirmCancel ? (
            <div className="space-y-3 rounded-xl bg-[#b42318]/5 p-4">
              <p className="text-[14px]">Cancel {o.orderNo}? The customer gets an email saying their {money(o.total)} refund is on its way, so refund it from the Paystack dashboard today.</p>
              <div className="flex gap-2">
                <Button variant="danger" disabled={m.isPending} onClick={() => m.mutate({ status: 'cancelled', note: 'Cancelled by Dera' })}>Cancel order</Button>
                <Button variant="quiet" onClick={() => setConfirmCancel(false)}>Keep order</Button>
              </div>
            </div>
          ) : (
            <Button variant="quiet" onClick={() => setConfirmCancel(true)}>Cancel this order</Button>
          )}
        </div>
      )}
      <div className="sr-only">
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') as OrderStatus | null) ?? undefined
  const open = params.get('open')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'orders', { status, q, page }], queryFn: () => adminApi.orders({ status, q, page }), placeholderData: keepPreviousData })
  const set = (k: string, v: string | null) =>
    setParams((p) => {
      if (v) p.set(k, v)
      else p.delete(k)
      return p
    })

  return (
    <div className="space-y-6">
      <PageHead title="Orders" body="Pack paid orders, hand them to riders, and keep customers updated. Every status change updates the customer's tracking page live, and key steps are emailed to them." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5 md:mx-0 md:px-0" role="tablist">
          {TABS.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={(status ?? 'all') === t}
              onClick={() => {
                set('status', t === 'all' ? null : t)
                setPage(1)
              }}
              className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold ${(status ?? 'all') === t ? 'bg-espresso text-cream' : 'text-ink/65 hover:bg-ink/5'}`}
            >
              {t === 'all' ? 'All' : STATUS[t].label}
            </button>
          ))}
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search orders</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/40" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
            placeholder="Order number, name, email or phone"
            className={`${inputCls} pl-10`}
          />
        </label>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <p className="p-6 text-ink/50">Loading orders…</p>
        ) : !data?.orders.length ? (
          <Empty title="No orders here" body={q ? `Nothing matches "${q}". Check the order number or try the customer's phone.` : 'Orders in this stage will show up here.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[14px]">
              <thead>
                <tr className="border-b border-ink/10 text-left text-[12px] text-ink/55">
                  <th className="px-5 py-3 font-semibold">Order</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Items</th>
                  <th className="px-3 py-3 font-semibold">Delivery</th>
                  <th className="px-3 py-3 font-semibold">Stage</th>
                  <th className="px-5 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[0.07]">
                {data.orders.map((o: AdminOrder) => (
                  <tr key={o._id} onClick={() => set('open', o._id)} className="cursor-pointer hover:bg-ink/[0.025]">
                    <td className="px-5 py-3">
                      <button className="tabular font-semibold hover:underline" onClick={() => set('open', o._id)}>{o.orderNo}</button>
                      <p className="text-[12px] text-ink/50">{ago(o.createdAt)}</p>
                    </td>
                    <td className="px-3 py-3">
                      {o.customer.name}
                      <p className="text-[12px] text-ink/50">{o.shipping.city}, {o.shipping.country}</p>
                    </td>
                    <td className="px-3 py-3 text-ink/70">{o.items.reduce((n, i) => n + i.qty, 0)} {o.items.reduce((n, i) => n + i.qty, 0) === 1 ? 'piece' : 'pieces'}</td>
                    <td className="px-3 py-3 text-ink/70">{METHOD[o.shipping.method]}</td>
                    <td className="px-3 py-3"><StatusPill status={o.status} /></td>
                    <td className="tabular px-5 py-3 text-right font-medium">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {data && data.pages > 1 && (
        <div className="flex items-center justify-between text-[14px]">
          <p className="text-ink/60">{data.total} orders</p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}

      <Drawer open={!!open} onClose={() => set('open', null)} title="Order">
        {open && <OrderDetail id={open} onClose={() => set('open', null)} />}
      </Drawer>
    </div>
  )
}
