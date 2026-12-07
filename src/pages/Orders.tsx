import { useMutation, useQuery } from '@tanstack/react-query'
import { CircleCheck, MessageCircle } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { OrderTimeline } from '../components/OrderTimeline'
import { api, DEMO } from '../lib/api'
import { useTitle, useWhatsApp } from '../lib/hooks'
import { getSocket } from '../lib/socket'
import { useCart, useMoney } from '../lib/stores'
import type { OrderStatus, PublicOrder } from '../lib/types'

/** Subscribes to live updates for one order. In demo mode, simulates the order moving along. */
function useLiveOrder(initial: PublicOrder | undefined) {
  const [order, setOrder] = useState(initial)
  useEffect(() => {
    setOrder(initial)
  }, [initial])
  useEffect(() => {
    if (!initial) return
    const socket = getSocket()
    if (socket) {
      socket.emit('order:watch', initial.orderNo)
      const on = (o: PublicOrder) => o.orderNo === initial.orderNo && setOrder(o)
      socket.on('order:update', on)
      return () => {
        socket.emit('order:unwatch', initial.orderNo)
        socket.off('order:update', on)
      }
    }
    if (!DEMO) return
    const flow: [OrderStatus, string][] = [
      ['packed', 'Checked and folded by Ifeoma'],
      ['dispatched', 'Handed to the Lagos rider team'],
      ['out_for_delivery', 'Emeka is on the way'],
    ]
    let i = 0
    const t = window.setInterval(() => {
      if (i >= flow.length) return window.clearInterval(t)
      const [status, note] = flow[i++]
      setOrder((o) => (o ? { ...o, status, events: [...o.events, { status, note, at: new Date().toISOString() }], shipping: { ...o.shipping, rider: status === 'out_for_delivery' ? 'Emeka, 0802 *** 1190' : o.shipping.rider } } : o))
    }, 2600)
    return () => window.clearInterval(t)
  }, [initial])
  return order
}

export function Confirm() {
  useTitle('Order confirmed')
  const [params] = useSearchParams()
  const reference = params.get('reference') ?? params.get('trxref') ?? ''
  const clear = useCart((s) => s.clear)
  const money = useMoney()
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['verify', reference], queryFn: () => api.verifyPayment(reference), enabled: !!reference, retry: 2 })

  useEffect(() => {
    if (data?.status === 'success') clear()
  }, [data, clear])

  if (isLoading) return <p className="py-40 text-center text-ink/60">Confirming your payment with Paystack…</p>
  if (isError || !data || data.status !== 'success')
    return (
      <div className="mx-auto max-w-[560px] px-5 py-28 text-center">
        <h1 className="font-condensed text-[44px] font-extrabold leading-none">We could not confirm this payment</h1>
        <p className="mt-4 text-ink/65">{(error as Error)?.message ?? 'The payment was not completed.'} If money left your account, message us with the reference below and we'll sort it out.</p>
        <p className="tabular mt-4 font-semibold">{reference}</p>
        <Link to="/checkout" className="mt-8 inline-block rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Back to checkout</Link>
      </div>
    )

  const o = data.order
  return (
    <div className="mx-auto max-w-[720px] px-5 pb-24 pt-16 text-center md:pt-24">
      <CircleCheck className="mx-auto size-16 text-palm" strokeWidth={1.5} />
      <h1 className="font-condensed mt-6 text-[clamp(40px,6vw,72px)] font-extrabold leading-none tracking-[-0.02em]">Thank you. Order {o.orderNo} is confirmed.</h1>
      <p className="mx-auto mt-5 max-w-[46ch] text-[17px] text-ink/70">We've emailed your receipt, and we'll email you when it's on its way. Most Lagos orders arrive within 2 days.</p>
      <div className="mx-auto mt-10 max-w-[480px] rounded-[24px] bg-cream-dim p-6 text-left">
        <ul className="space-y-2 text-[15px]">
          {o.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-4">
              <span>{i.qty} × {i.name}, {i.colour}, size {i.size}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between border-t border-ink/10 pt-4 font-semibold">
          <span>Paid</span>
          <span className="tabular">{money(o.total)}</span>
        </p>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to={`/track/${o.orderNo}`} className="rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Track this order</Link>
        <Link to="/shop" className="rounded-full border border-ink/20 px-6 py-3.5 font-semibold">Keep shopping</Link>
      </div>
    </div>
  )
}

export function Track() {
  const wa = useWhatsApp()
  useTitle('Track an order')
  const { orderNo: routeNo } = useParams()
  const navigate = useNavigate()
  const [orderNo, setOrderNo] = useState(routeNo ?? '')
  const [phone, setPhone] = useState('')
  const [formError, setFormError] = useState('')
  const lookup = useMutation({ mutationFn: (v: { no: string; last4: string }) => api.track(v.no, v.last4) })
  const order = useLiveOrder(lookup.data)

  useEffect(() => {
    if (routeNo) lookup.mutate({ no: routeNo, last4: '' })
  }, [routeNo]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^DR-\d{5,}$/i.test(orderNo.trim())) return setFormError('Order numbers look like DR-24816. Find yours in your confirmation email.')
    setFormError('')
    navigate(`/track/${orderNo.trim().toUpperCase()}`, { replace: true })
    lookup.mutate({ no: orderNo.trim(), last4: phone.replace(/\D/g, '').slice(-4) })
  }

  return (
    <div className="mx-auto grid max-w-[1200px] gap-12 px-5 pb-24 pt-10 md:grid-cols-2 md:px-8 md:pt-14">
      <div>
        <h1 className="font-condensed text-[clamp(44px,6vw,80px)] font-extrabold leading-none tracking-[-0.02em]">Track your order</h1>
        <p className="mt-4 max-w-[42ch] text-[17px] text-ink/70">See where your order is right now. This page updates by itself, and we email you when it's on its way.</p>
        <form onSubmit={submit} noValidate className="mt-8 max-w-[440px] space-y-4">
          <div>
            <label htmlFor="ord" className="mb-1.5 block text-[14px] font-medium">Order number</label>
            <input id="ord" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} placeholder="DR-24816" className="tabular w-full rounded-xl border border-ink/15 bg-cream px-4 py-3 text-[16px] focus:border-espresso focus:outline-none" />
          </div>
          <div>
            <label htmlFor="ph" className="mb-1.5 block text-[14px] font-medium">Last 4 digits of your phone number</label>
            <input id="ph" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" maxLength={4} placeholder="4471" className="tabular w-full rounded-xl border border-ink/15 bg-cream px-4 py-3 text-[16px] focus:border-espresso focus:outline-none" />
          </div>
          <button disabled={lookup.isPending} className="rounded-full bg-espresso px-6 py-3.5 text-[16px] font-semibold text-cream disabled:opacity-70">{lookup.isPending ? 'Finding your order…' : 'Track order'}</button>
          {(formError || lookup.isError) && <p className="text-[14px] font-medium text-[#b42318]">{formError || (lookup.error as Error).message}</p>}
          {DEMO && !order && <p className="text-[14px] text-ink/55">Demo: try DR-24816, or place an order and use its number.</p>}
        </form>
      </div>
      <div className="rounded-[28px] bg-cream-dim p-6 md:p-8">
        {!order ? (
          <div className="grid min-h-[320px] place-items-center text-center text-ink/55">
            <p className="max-w-[30ch]">Your order's progress appears here, updating live as we pack and dispatch it.</p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="tabular text-[18px] font-semibold">{order.orderNo}</p>
                <p className="text-[14px] text-ink/60">{order.items.map((i) => i.name).join(', ')}</p>
              </div>
              <span className="flex items-center gap-2 rounded-full bg-palm/10 px-3 py-1 text-[13px] font-semibold text-palm">
                <span className="size-2 rounded-full bg-palm" />
                Live
              </span>
            </div>
            <div className="mt-8">
              <OrderTimeline order={order} />
            </div>
            <a
              href={wa(`Hi Dera, I have a question about order ${order.orderNo}.`)}
              target="_blank"
              rel="noreferrer"
              className="mt-8 flex items-center gap-2 border-t border-ink/10 pt-5 text-[14px] font-medium text-ink/70 hover:text-ink"
            >
              <MessageCircle className="size-4 text-palm" />
              Questions about this order? Chat with us on WhatsApp
            </a>
          </>
        )}
      </div>
    </div>
  )
}
