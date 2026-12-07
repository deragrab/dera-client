import { useMutation, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ProductImage } from '../components/art'
import { pad, useCountdown } from '../components/useCountdown'
import { api, ApiError } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { useAuth } from '../lib/stores'
import type { Product } from '../lib/types'

type Mode = 'register' | 'signin'

/* ── The moving lookbook wall: three columns of pieces drifting at different speeds ── */
function Wall({ products }: { products: Product[] }) {
  const reduce = useReducedMotion()
  const cols = useMemo(() => {
    const list = products.length ? products : []
    return [0, 1, 2].map((c) => list.filter((_, i) => i % 3 === c).concat(list.filter((_, i) => i % 3 !== c)).slice(0, 6))
  }, [products])
  if (!products.length) return null
  return (
    <div className="absolute inset-0 grid grid-cols-3 gap-3 overflow-hidden px-3 [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_70%,transparent)]" aria-hidden>
      {cols.map((col, c) => (
        <div key={c} className={c === 1 ? '-mt-24' : c === 2 ? '-mt-10' : ''}>
          <div
            className="flex flex-col gap-3"
            style={reduce ? undefined : { animation: `wall ${38 + c * 9}s linear infinite`, animationDirection: c === 1 ? 'reverse' : 'normal' }}
          >
            {/* Two copies, so the loop is seamless. */}
            {[...col, ...col].map((p, i) => (
              <div key={`${p._id}-${i}`} className="aspect-[4/5] overflow-hidden rounded-[18px] bg-cream/5">
                <ProductImage product={p} colourIndex={i % Math.max(1, p.colours.length)} sizes="20vw" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function DropChip() {
  const { data: drop } = useQuery({ queryKey: ['drop'], queryFn: api.nextDrop })
  const target = useMemo(() => (drop ? new Date(drop.opensAt) : new Date()), [drop])
  const t = useCountdown(target)
  if (!drop || t.done) return null
  return (
    <Link to="/drops" className="inline-flex items-center gap-2.5 rounded-full bg-cream/10 py-1.5 pl-2 pr-4 text-[13px] text-cream backdrop-blur-md hover:bg-cream/15">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-sand opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-sand" />
      </span>
      <span>
        <span className="font-semibold">{drop.name}</span> opens in{' '}
        <span className="tabular font-semibold">
          {t.days > 0 ? `${t.days}d ` : ''}
          {pad(t.hours)}:{pad(t.minutes)}:{pad(t.seconds)}
        </span>
      </span>
    </Link>
  )
}

const PERKS = ['Email reminders before every drop opens', 'Live tracking on every order', 'Your details saved for faster checkout', 'Post your fits to the community']

function Showcase({ mode }: { mode: Mode }) {
  const { data } = useQuery({ queryKey: ['products', 'all'], queryFn: () => api.products({}) })
  const products = data?.items ?? []
  return (
    <section className="relative isolate overflow-hidden bg-espresso-deep text-cream lg:sticky lg:top-0 lg:h-svh">
      <Wall products={products} />
      <div className="absolute inset-0 -z-0 bg-gradient-to-t from-espresso-deep via-espresso-deep/70 to-espresso-deep/10" />
      <div className="relative flex h-full min-h-[340px] flex-col justify-between gap-10 p-6 sm:p-8 lg:p-12">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="font-condensed text-[30px] font-extrabold leading-none" aria-label="Dera home">DERA</Link>
          <div className="hidden sm:block">
            <DropChip />
          </div>
        </div>
        <div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1
              key={mode}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="font-condensed max-w-[12ch] text-[clamp(52px,8vw,120px)] font-extrabold uppercase leading-[0.86] tracking-[-0.02em]"
            >
              {mode === 'register' ? 'Get in before the drop.' : 'Welcome back.'}
            </motion.h1>
          </AnimatePresence>
          <ul className="mt-8 hidden max-w-[440px] grid-cols-2 gap-x-6 gap-y-3 text-[14px] text-cream/80 lg:grid">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-sand" strokeWidth={2.5} />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-6 sm:hidden">
            <DropChip />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── Form ── */
const field =
  'peer w-full rounded-2xl border border-ink/15 bg-white/70 px-4 pb-2.5 pt-6 text-[16px] text-ink transition-colors placeholder:text-transparent focus:border-espresso focus:bg-white focus:outline-none aria-[invalid=true]:border-[#b42318]'
const floatLabel =
  'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] text-ink/50 transition-all duration-200 peer-focus:top-3.5 peer-focus:text-[12px] peer-focus:font-semibold peer-focus:text-ink/70 peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:text-[12px] peer-[:not(:placeholder-shown)]:font-semibold peer-[:not(:placeholder-shown)]:text-ink/70'

function Input({ id, label, error, hint, right, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string; hint?: string; right?: React.ReactNode }) {
  return (
    <div>
      <div className="relative">
        <input id={id} placeholder={label} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-msg` : undefined} className={`${field} ${right ? 'pr-12' : ''}`} {...props} />
        <label htmlFor={id} className={floatLabel}>{label}</label>
        {right && <div className="absolute right-2 top-1/2 -translate-y-1/2">{right}</div>}
      </div>
      {(error || hint) && (
        <p id={`${id}-msg`} className={`mt-1.5 px-1 text-[13px] ${error ? 'font-medium text-[#b42318]' : 'text-ink/55'}`}>{error ?? hint}</p>
      )}
    </div>
  )
}

function strength(pw: string) {
  if (!pw) return 0
  let s = pw.length >= 8 ? 1 : 0
  if (pw.length >= 12) s++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++
  return Math.min(s, 4)
}

function Done({ name }: { name: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="py-10 text-center" role="status">
      <motion.span
        initial={reduce ? false : { scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
        className="mx-auto grid size-16 place-items-center rounded-full bg-espresso text-cream"
      >
        <Check className="size-8" strokeWidth={2.5} />
      </motion.span>
      <p className="font-condensed mt-6 text-[44px] font-extrabold uppercase leading-none">You're in, {name.split(' ')[0]}.</p>
      <p className="mt-3 text-ink/60">Taking you to your account…</p>
    </motion.div>
  )
}

export default function Join() {
  const [params, setParams] = useSearchParams()
  const mode: Mode = params.get('mode') === 'signin' ? 'signin' : 'register'
  const next = params.get('next') || '/account'
  const user = useAuth((s) => s.user)
  const signIn = useAuth((s) => s.signIn)
  const navigate = useNavigate()
  useTitle(mode === 'register' ? 'Create your account' : 'Sign in')

  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', marketing: false })
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState<string | null>(null)

  const setMode = (m: Mode) => {
    setErrors({})
    setParams((p) => (m === 'signin' ? p.set('mode', 'signin') : p.delete('mode'), p), { replace: true })
  }

  const m = useMutation({
    mutationFn: () =>
      mode === 'signin'
        ? api.login(f.email.trim(), f.password)
        : api.register({ name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() || undefined, password: f.password, marketing: f.marketing }),
    onSuccess: (r) => {
      if (mode === 'register') {
        setDone(r.user.name)
        window.setTimeout(() => (signIn(r.token, r.user), navigate(next, { replace: true })), 1400)
      } else {
        signIn(r.token, r.user)
        navigate(next, { replace: true })
      }
    },
  })

  // Already signed in: nothing to do here (but let the success moment finish first).
  if (user && !done) return <Navigate to={next} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (mode === 'register' && f.name.trim().length < 2) errs.name = 'Enter your name.'
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) errs.email = 'Enter an email like name@example.com.'
    if (mode === 'register' && f.phone.trim() && f.phone.replace(/\D/g, '').length < 10) errs.phone = 'Enter a phone number with at least 10 digits, or leave it empty.'
    if (mode === 'register' ? f.password.length < 8 : !f.password) errs.password = mode === 'register' ? 'Use at least 8 characters.' : 'Enter your password.'
    setErrors(errs)
    if (!Object.keys(errs).length) m.mutate()
  }
  const set = (k: 'name' | 'email' | 'phone' | 'password') => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const err = m.error as ApiError | null
  const exists = mode === 'register' && err?.status === 409
  const score = strength(f.password)

  return (
    <div className="min-h-svh bg-cream lg:grid lg:grid-cols-[1.1fr_1fr]">
      <Showcase mode={mode} />

      <section className="flex min-h-[60svh] flex-col px-5 pb-10 pt-6 sm:px-10 lg:min-h-svh lg:px-16">
        <div className="flex justify-end">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-medium text-ink/65 hover:bg-ink/5 hover:text-ink">
            <ArrowLeft className="size-4" />
            Back to the store
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-8">
          {done ? (
            <Done name={done} />
          ) : (
            <>
              <div className="relative grid grid-cols-2 rounded-full bg-ink/[0.06] p-1 text-[15px]" role="tablist" aria-label="Account">
                {(['register', 'signin'] as const).map((x) => (
                  <button key={x} role="tab" aria-selected={mode === x} onClick={() => setMode(x)} className={`relative z-10 rounded-full py-2.5 font-semibold transition-colors ${mode === x ? 'text-cream' : 'text-ink/60 hover:text-ink'}`}>
                    {mode === x && <motion.span layoutId="join-tab" className="absolute inset-0 -z-10 rounded-full bg-espresso" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    {x === 'register' ? 'Create account' : 'Sign in'}
                  </button>
                ))}
              </div>

              <h2 className="mt-8 text-[26px] font-semibold leading-tight">{mode === 'register' ? 'Make your Dera account' : 'Sign in to your account'}</h2>
              <p className="mt-1.5 text-[15px] text-ink/60">
                {mode === 'register' ? 'It takes a minute. You can shop without one too.' : 'See your orders and check out faster.'}
              </p>

              <form onSubmit={submit} noValidate className="mt-7 space-y-3.5">
                <AnimatePresence initial={false}>
                  {mode === 'register' && (
                    <motion.div key="name" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <Input id="j-name" label="Full name" autoComplete="name" value={f.name} onChange={set('name')} error={errors.name} />
                    </motion.div>
                  )}
                </AnimatePresence>
                <Input id="j-email" label="Email" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set('email')} error={errors.email} />
                <AnimatePresence initial={false}>
                  {mode === 'register' && (
                    <motion.div key="phone" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <Input id="j-phone" label="Phone (optional)" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} error={errors.phone} hint="For delivery updates." />
                    </motion.div>
                  )}
                </AnimatePresence>
                <div>
                  <Input
                    id="j-pw"
                    label="Password"
                    type={show ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={f.password}
                    onChange={set('password')}
                    error={errors.password}
                    hint={mode === 'register' && !f.password ? 'At least 8 characters.' : undefined}
                    right={
                      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="grid size-9 place-items-center rounded-full text-ink/55 hover:bg-ink/5 hover:text-ink">
                        {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                      </button>
                    }
                  />
                  {mode === 'register' && f.password && !errors.password && (
                    <div className="mt-2 flex items-center gap-3 px-1" aria-live="polite">
                      <div className="flex flex-1 gap-1">
                        {[1, 2, 3, 4].map((i) => (
                          <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${score >= i ? (score <= 1 ? 'bg-[#b42318]' : score === 2 ? 'bg-sand' : 'bg-palm') : 'bg-ink/10'}`} />
                        ))}
                      </div>
                      <span className="w-14 text-right text-[12px] font-semibold text-ink/60">{f.password.length < 8 ? 'Too short' : ['', 'Weak', 'Okay', 'Good', 'Strong'][score]}</span>
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <label className="flex items-start gap-3 rounded-2xl bg-ink/[0.035] p-4 text-[14px]">
                    <input type="checkbox" checked={f.marketing} onChange={(e) => setF((x) => ({ ...x, marketing: e.target.checked }))} className="mt-0.5 size-4 accent-espresso" />
                    <span>
                      <span className="font-semibold">Email me about new drops</span>
                      <span className="block text-ink/60">Unsubscribe from any email.</span>
                    </span>
                  </label>
                )}

                {err && (
                  <p className="rounded-2xl bg-[#b42318]/5 px-4 py-3 text-[14px] text-[#b42318]" role="alert">
                    {err.message}{' '}
                    {exists && (
                      <button type="button" onClick={() => setMode('signin')} className="font-semibold underline underline-offset-4">
                        Sign in instead
                      </button>
                    )}
                  </p>
                )}

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  disabled={m.isPending}
                  className="group relative mt-2 w-full overflow-hidden rounded-full bg-espresso py-4 text-[16px] font-semibold text-cream transition-colors hover:bg-espresso-deep disabled:opacity-70"
                >
                  {m.isPending ? 'One moment…' : mode === 'register' ? 'Create my account' : 'Sign in'}
                </motion.button>
              </form>

              <p className="mt-6 text-center text-[14px] text-ink/60">
                {mode === 'register' ? (
                  <>
                    Already have an account?{' '}
                    <button onClick={() => setMode('signin')} className="font-semibold text-ink underline underline-offset-4">Sign in</button>
                  </>
                ) : (
                  <>
                    New to Dera?{' '}
                    <button onClick={() => setMode('register')} className="font-semibold text-ink underline underline-offset-4">Create an account</button>
                  </>
                )}
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

