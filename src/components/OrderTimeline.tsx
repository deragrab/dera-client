import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import type { OrderStatus, PublicOrder } from '../lib/types'

const STEPS: { status: OrderStatus; title: string; pending: string }[] = [
  { status: 'paid', title: 'Payment confirmed', pending: 'Waiting for payment' },
  { status: 'packed', title: 'Packed', pending: 'Checked and folded by hand' },
  { status: 'dispatched', title: 'With the courier', pending: 'Handed to our delivery partner' },
  { status: 'out_for_delivery', title: 'With your rider', pending: 'On the way to you' },
  { status: 'delivered', title: 'Delivered', pending: 'Estimated within your delivery window' },
]

export function OrderTimeline({ order }: { order: PublicOrder }) {
  const reached = STEPS.findIndex((s) => s.status === order.status)
  const fmt = (iso: string) => new Date(iso).toLocaleString('en-NG', { weekday: 'short', hour: 'numeric', minute: '2-digit' })
  return (
    <ol>
      {STEPS.map((s, i) => {
        const ev = order.events.find((e) => e.status === s.status)
        const state = i < reached ? 'done' : i === reached ? 'now' : 'next'
        return (
          <li key={s.status} className="relative flex gap-4 pb-8 last:pb-0">
            {i < STEPS.length - 1 && (
              <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 bg-ink/10">
                <motion.span className="block w-full origin-top bg-espresso" initial={false} animate={{ height: i < reached ? '100%' : '0%' }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
              </span>
            )}
            <span className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 transition-colors duration-500 ${state === 'done' || (state === 'now' && s.status === 'delivered') ? 'border-espresso bg-espresso text-cream' : state === 'now' ? 'border-espresso bg-cream' : 'border-ink/15 bg-cream'}`}>
              {state === 'done' || (state === 'now' && s.status === 'delivered') ? <Check className="size-4" strokeWidth={3} /> : state === 'now' ? <span className="size-2.5 rounded-full bg-espresso" /> : null}
            </span>
            <div className={`pt-1 transition-opacity duration-500 ${state === 'next' ? 'opacity-45' : ''}`}>
              <p className="font-semibold">{s.title}</p>
              <p className="text-[14px] text-ink/60">
                {ev ? (
                  <>
                    {ev.note && ev.note !== s.title ? `${ev.note}, ` : ''}
                    <span className="tabular">{fmt(ev.at)}</span>
                  </>
                ) : (
                  s.pending
                )}
                {s.status === 'out_for_delivery' && order.shipping.rider && state !== 'next' ? `. Rider: ${order.shipping.rider}` : ''}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
