import { useMutation, useQuery } from '@tanstack/react-query'
import { Boxes, ChartNoAxesCombined, Clapperboard, ExternalLink, Gauge, Inbox, LockKeyhole, LogOut, Menu, Package, Settings2, ShieldCheck, Timer, Users, UsersRound, X } from 'lucide-react'
import { Suspense, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { api, DEMO } from '../lib/api'
import { useStaffAuth } from '../lib/stores'
import { adminApi, takeStaffNotice } from './api'
import { Button, Field, inputCls } from './ui'

function StaffSignIn() {
  const signIn = useStaffAuth((s) => s.signIn)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice] = useState(takeStaffNotice)
  const m = useMutation({
    mutationFn: async () => {
      const r = await api.login(email, password, 'staff')
      if (r.user.role === 'customer') throw new Error('This account does not have staff access. Ask an admin to change your role.')
      return r
    },
    onSuccess: (r) => signIn(r.token, r.user),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    m.mutate()
  }
  return (
    <div className="grid min-h-svh place-items-center bg-espresso-deep px-5">
      <div className="w-full max-w-[400px] rounded-[24px] bg-cream p-8">
        <p className="font-condensed text-[34px] font-extrabold leading-none">DERA</p>
        <h1 className="mt-6 text-[20px] font-semibold">Staff sign in</h1>
        <p className="mt-1 text-[14px] text-ink/60">For the Dera team. Customers sign in from the store.</p>
        {notice && !m.isPending && <p className="mt-4 rounded-xl bg-[#f5e3c4] px-4 py-3 text-[14px] text-[#7a4a12]">{notice}</p>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email" htmlFor="se">
            <input id="se" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Password" htmlFor="sp">
            <input id="sp" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </Field>
          {m.isError && <p className="text-[13px] font-medium text-[#b42318]">{(m.error as Error).message}</p>}
          <Button className="w-full py-3" disabled={m.isPending}>{m.isPending ? 'Signing in…' : 'Sign in'}</Button>
        </form>
        {DEMO && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => signIn('demo', { id: 'admin', name: 'Ifeoma', email: 'admin@dera.ng', role: 'admin' })} className="rounded-full border border-ink/15 py-3 text-[14px] font-semibold hover:border-ink/40">
              Demo as admin
            </button>
            <button onClick={() => signIn('demo', { id: 'support', name: 'Tobi', email: 'tobi@dera.ng', role: 'support' })} className="rounded-full border border-ink/15 py-3 text-[14px] font-semibold hover:border-ink/40">
              Demo as support
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Pages only admins can open. The API enforces this too; this just shows a clear message. */
const ADMIN_ONLY = ['/admin/customers', '/admin/staff', '/admin/settings']

function AdminOnlyNotice() {
  return (
    <div className="mx-auto max-w-[460px] py-20 text-center">
      <LockKeyhole className="mx-auto size-8 text-ink/40" strokeWidth={1.5} />
      <h1 className="mt-4 text-[20px] font-semibold">Only admins can open this page</h1>
      <p className="mt-2 text-[15px] text-ink/60">Ask an admin if you need something here.</p>
      <Link to="/admin" className="mt-6 inline-block rounded-full bg-espresso px-5 py-3 text-[14px] font-semibold text-cream">Back to overview</Link>
    </div>
  )
}

export default function AdminLayout() {
  const { user, signOut } = useStaffAuth()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const staff = user && (user.role === 'admin' || user.role === 'support')
  const { data: stats } = useQuery({ queryKey: ['admin', 'stats'], queryFn: adminApi.stats, enabled: !!staff, refetchInterval: 60_000 })
  const { data: convs } = useQuery({ queryKey: ['admin', 'conversations'], queryFn: adminApi.conversations, enabled: !!staff, refetchInterval: 30_000 })

  if (!staff) return <StaffSignIn />

  const toPack = stats?.byStatus.paid ?? 0
  const waiting = convs?.filter((c) => c.lastFrom === 'customer').length ?? 0
  const isAdmin = user.role === 'admin'
  // Support: sales (no profit), orders, products, campaigns, drops, community, inbox. Admin: everything.
  const nav = [
    { to: '/admin', label: 'Overview', icon: Gauge, end: true },
    { to: '/admin/sales', label: isAdmin ? 'Sales and profit' : 'Sales', icon: ChartNoAxesCombined },
    { to: '/admin/orders', label: 'Orders', icon: Package, count: toPack },
    { to: '/admin/products', label: 'Products', icon: Boxes },
    { to: '/admin/campaigns', label: 'Campaigns', icon: Clapperboard },
    { to: '/admin/drops', label: 'Drops', icon: Timer },
    { to: '/admin/community', label: 'Community', icon: UsersRound, count: stats?.pendingPosts },
    { to: '/admin/inbox', label: 'Inbox', icon: Inbox, count: waiting },
    ...(isAdmin
      ? [
          { to: '/admin/customers', label: 'Customers', icon: Users },
          { to: '/admin/staff', label: 'Staff', icon: ShieldCheck },
          { to: '/admin/settings', label: 'Settings', icon: Settings2 },
        ]
      : []),
  ]
  const blocked = !isAdmin && ADMIN_ONLY.some((p) => pathname.startsWith(p))

  const sidebar = (
    <div className="flex h-full flex-col bg-espresso-deep text-cream">
      <div className="flex items-center justify-between px-6 py-6">
        <Link to="/admin" className="font-condensed text-[28px] font-extrabold leading-none">DERA</Link>
        <span className="rounded-full bg-cream/10 px-2.5 py-1 text-[11px] font-semibold text-cream/80">{isAdmin ? 'Admin' : 'Support'}</span>
      </div>
      <nav className="flex-1 space-y-0.5 px-3" aria-label="Admin">
        {nav.map(({ to, label, icon: Icon, end, count }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors ${isActive ? 'bg-cream text-espresso-deep' : 'text-cream/75 hover:bg-cream/10 hover:text-cream'}`}
          >
            <Icon className="size-[18px]" strokeWidth={1.75} />
            <span className="flex-1">{label}</span>
            {!!count && <span className="tabular rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold text-espresso-deep">{count}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-cream/10 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-cream/75 hover:bg-cream/10 hover:text-cream">
          <ExternalLink className="size-[18px]" strokeWidth={1.75} />
          View store
        </Link>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-cream/75 hover:bg-cream/10 hover:text-cream">
          <LogOut className="size-[18px]" strokeWidth={1.75} />
          Sign out, {user.name.split(' ')[0]}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-svh bg-cream lg:grid lg:grid-cols-[248px_1fr]">
      {/* The column itself stretches to the full page height so the dark background never runs out;
          only the inner panel is sticky (sticky alone breaks where the page is shown inside a frame). */}
      <aside className="hidden bg-espresso-deep lg:block">
        <div className="sticky top-0 h-svh max-h-full">{sidebar}</div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-espresso-deep/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[260px]">{sidebar}</div>
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute left-[272px] top-4 grid size-10 place-items-center rounded-full bg-cream">
            <X className="size-5" />
          </button>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink/10 bg-cream/90 px-5 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid size-10 place-items-center">
            <Menu className="size-5" />
          </button>
          <span className="font-condensed text-[24px] font-extrabold">DERA</span>
          <span className="w-10" />
        </header>
        {DEMO && <p className="border-b border-ink/10 bg-[#f5e3c4] px-5 py-2 text-center text-[13px] text-[#7a4a12] md:px-10">Demo data. Changes last until you reload. Connect the backend to manage the live store.</p>}
        <main className="mx-auto max-w-[1280px] px-5 py-8 md:px-10 md:py-10">
          <Suspense fallback={<p className="py-20 text-center text-ink/50">Loading…</p>}>
            {blocked ? <AdminOnlyNotice /> : <Outlet />}
          </Suspense>
        </main>
      </div>
    </div>
  )
}
