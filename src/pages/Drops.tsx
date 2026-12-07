import { useMutation, useQuery } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { ProductCard } from '../components/ProductCard'
import { pad, useCountdown } from '../components/useCountdown'
import { api } from '../lib/api'
import { useTitle } from '../lib/hooks'

export default function Drops() {
  useTitle('Drops')
  const { data: drop, isLoading } = useQuery({ queryKey: ['drop'], queryFn: api.nextDrop })
  const target = useMemo(() => (drop ? new Date(drop.opensAt) : new Date()), [drop])
  const t = useCountdown(target)
  const [contact, setContact] = useState('')
  const [error, setError] = useState('')
  const remind = useMutation({ mutationFn: () => api.remindDrop(drop!._id, contact.trim()) })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/\S+@\S+\.\S+/.test(contact)) return setError('Enter an email like name@example.com.')
    setError('')
    remind.mutate()
  }

  if (isLoading) return <div className="h-[70svh] animate-pulse bg-espresso" />
  if (!drop)
    return (
      <div className="mx-auto max-w-[640px] px-5 py-28 text-center">
        <h1 className="font-condensed text-[48px] font-extrabold">No drop scheduled yet</h1>
        <p className="mt-3 text-ink/65">Subscribe at the bottom of the page and we'll tell you when the next one is announced.</p>
      </div>
    )

  const when = target.toLocaleString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' })

  return (
    <>
      <section className="bg-espresso text-cream">
        <div className="mx-auto max-w-[1400px] px-5 py-20 md:px-8 md:py-28">
          <p className="text-[15px] text-cream/70">Opens {when} WAT</p>
          <h1 className="font-condensed mt-3 text-[clamp(48px,8vw,120px)] font-extrabold leading-[0.9] tracking-[-0.02em]">{drop.name}</h1>
          <p className="mt-5 max-w-[52ch] text-[17px] text-cream/75">{drop.description}</p>
          <div className="mt-12 flex gap-[6vw] border-y border-cream/15 py-10" role="timer" aria-label="Time until the drop opens">
            {[
              [t.days, 'Days'],
              [t.hours, 'Hours'],
              [t.minutes, 'Minutes'],
              [t.seconds, 'Seconds'],
            ].map(([v, l]) => (
              <div key={l as string}>
                <p className="tabular font-condensed text-[clamp(52px,8vw,120px)] font-extrabold leading-none">{pad(v as number)}</p>
                <p className="mt-3 text-[14px] text-cream/60">{l}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 max-w-[560px]">
            {remind.isSuccess ? (
              <p className="flex items-start gap-3 rounded-2xl bg-cream/10 p-5">
                <CircleCheck className="mt-0.5 size-5 shrink-0" />
                You're on the list. We'll email you 15 minutes before {drop.name.split(':')[0]} opens.
              </p>
            ) : (
              <form onSubmit={submit} noValidate>
                <p className="font-semibold">Get an email reminder</p>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <label htmlFor="contact" className="sr-only">Email address</label>
                  <input id="contact" value={contact} onChange={(e) => setContact(e.target.value)} type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" className="flex-1 rounded-full border border-cream/20 bg-transparent px-5 py-3.5 text-[16px] placeholder:text-cream/40 focus:border-cream/60 focus:outline-none" />
                  <button disabled={remind.isPending} className="rounded-full bg-cream px-6 py-3.5 text-[16px] font-semibold text-ink disabled:opacity-70">Notify me</button>
                </div>
                {(error || remind.isError) && <p className="mt-2 text-[14px] text-sand">{error || (remind.error as Error).message}</p>}
              </form>
            )}
          </div>
        </div>
      </section>
      {drop.products.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-8">
          <h2 className="font-condensed text-[clamp(32px,4vw,52px)] font-extrabold leading-none tracking-[-0.02em]">In this drop</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4">
            {drop.products.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
