import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { House, LayoutDashboard, LayoutGrid, Menu, Search, ShoppingBag, Timer, User, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useMeta, useSale } from '../lib/hooks'
import { priceInfo } from '../lib/sale'
import { PriceTag } from './PriceTag'
import { useTaxonomy } from '../lib/taxonomy'
import { cartCount, useAuth, useCart, useStaffAuth, useUi } from '../lib/stores'
import { ProductImage } from './art'
import { CurrencyPicker } from './CurrencyPicker'

/** Main menu: every section from the admin (Tops, Bottoms, and any added later), between New in and Drops. */
function useNav() {
  const t = useTaxonomy()
  return [{ label: 'New in', to: '/shop' }, ...t.sections.map((s) => ({ label: s.label, to: `/shop/${s.slug}` })), { label: 'Drops', to: '/drops' }, { label: 'Community', to: '/community' }]
}

function SearchOverlay() {
  const { searchOpen, set } = useUi()
  const [q, setQ] = useState('')
  const sale = useSale()
  const navigate = useNavigate()
  const { data } = useQuery({ queryKey: ['search', q], queryFn: () => api.products({ q }), enabled: q.trim().length > 1 })

  useEffect(() => {
    if (!searchOpen) setQ('')
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && set({ searchOpen: false })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searchOpen, set])

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-espresso-deep/40 backdrop-blur-sm" onClick={() => set({ searchOpen: false })} />
          <motion.div initial={{ y: -20 }} animate={{ y: 0 }} exit={{ y: -20 }} className="relative bg-cream shadow-2xl">
            <div className="mx-auto max-w-[1400px] px-5 pb-8 pt-5 md:px-8">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  set({ searchOpen: false })
                  navigate(`/shop?q=${encodeURIComponent(q)}`)
                }}
                className="flex items-center gap-3 border-b border-ink/15 pb-4"
              >
                <Search className="size-5 text-ink/50" />
                <label htmlFor="search" className="sr-only">Search Dera</label>
                <input id="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for tees, hoodies, cargos, jorts…" className="flex-1 bg-transparent text-[20px] focus:outline-none" />
                <button type="button" onClick={() => set({ searchOpen: false })} aria-label="Close search" className="grid size-10 place-items-center rounded-full hover:bg-ink/5">
                  <X className="size-5" />
                </button>
              </form>
              {q.trim().length > 1 && (
                <div className="mt-6">
                  {data?.items.length === 0 && <p className="text-ink/60">Nothing matches "{q}". Try a piece, like hoodie, cargo or jorts.</p>}
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                    {data?.items.slice(0, 6).map((p) => (
                      <Link key={p._id} to={`/product/${p.slug}`} onClick={() => set({ searchOpen: false })} className="group">
                        <div className="aspect-[4/5] overflow-hidden rounded-2xl">
                          <ProductImage product={p} />
                        </div>
                        <p className="mt-2 text-[14px] font-semibold">{p.name}</p>
                        <PriceTag info={priceInfo(p, sale)} chip={false} className="text-[13px] text-ink/60" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function MobileMenu() {
  const { menuOpen, set } = useUi()
  const nav = useNav()
  return (
    <AnimatePresence>
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div className="absolute inset-0 bg-espresso-deep/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => set({ menuOpen: false })} />
          <motion.nav initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-y-0 left-0 flex w-[85%] max-w-[360px] flex-col bg-cream p-6" aria-label="Menu">
            <div className="flex items-center justify-between">
              <span className="font-condensed text-[28px] font-extrabold">DERA</span>
              <button onClick={() => set({ menuOpen: false })} aria-label="Close menu" className="grid size-10 place-items-center">
                <X className="size-5" />
              </button>
            </div>
            <ul className="mt-8 space-y-1">
              {[...nav, { label: 'Track an order', to: '/track' }, { label: 'Account', to: '/account' }].map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} onClick={() => set({ menuOpen: false })} className="block py-2.5 font-condensed text-[30px] font-bold leading-tight">
                    {n.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-5 text-[15px]">
              <span className="text-ink/60">Show prices in</span>
              <CurrencyPicker placement="up" />
            </div>
          </motion.nav>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Header() {
  const meta = useMeta()
  const nav = useNav()
  const lines = useCart((s) => s.lines)
  const setOpen = useCart((s) => s.setOpen)
  const user = useAuth((s) => s.user)
  const staff = useStaffAuth((s) => s.user)
  const { set, heroDark } = useUi()
  const count = cartCount(lines)
  const { pathname } = useLocation()
  const overHero = pathname === '/'
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const light = overHero && !scrolled && heroDark // white text over dark hero slides

  return (
    <>
      <div className="bg-espresso-deep text-[13px] text-cream/85">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-2 md:px-8">
          {/* The message is set, or switched off, in Admin → Settings. */}
          <p className="min-w-0 truncate">{meta?.announcement ?? ''}</p>
          <div className="flex shrink-0 items-center gap-5">
            {/* Only staff signed in to /admin on this browser see this; customers never do. */}
            {staff && (
              <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 px-3 py-1 font-semibold text-cream hover:bg-cream/20">
                <LayoutDashboard className="size-3.5" />
                Back to dashboard
              </Link>
            )}
            <Link to="/track" className="hidden hover:text-cream sm:block">Track an order</Link>
            <CurrencyPicker tone="dark" />
          </div>
        </div>
      </div>

      <header className={`sticky top-0 z-40 transition-colors duration-500 ${overHero && !scrolled ? `bg-transparent ${light ? 'text-cream' : 'text-ink'}` : 'border-b border-ink/10 bg-cream/90 text-ink backdrop-blur-md'} ${overHero ? '-mb-16' : ''}`}>
        <div className="mx-auto grid h-16 max-w-[1400px] grid-cols-[1fr_auto_1fr] items-center px-5 md:px-8">
          <div className="flex items-center gap-7">
            <button onClick={() => set({ menuOpen: true })} className="grid place-items-center lg:hidden" aria-label="Open menu">
              <Menu className="size-6" strokeWidth={1.75} />
            </button>
            <nav className="hidden items-center gap-7 text-[15px] lg:flex" aria-label="Main">
              {nav.map((n) => (
                <NavLink key={n.to} to={n.to} end className={({ isActive }) => `transition-opacity ${isActive ? 'opacity-100' : 'opacity-75 hover:opacity-100'}`}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <Link to="/" className="font-condensed text-[30px] font-extrabold leading-none tracking-[-0.02em]" aria-label="Dera home">
            DERA
          </Link>
          <div className="flex items-center justify-end gap-5">
            <button onClick={() => set({ searchOpen: true })} aria-label="Search" className="grid place-items-center">
              <Search className="size-5" strokeWidth={1.75} />
            </button>
            <Link to="/account" aria-label={user ? `Account, ${user.name}` : 'Sign in'} className="hidden place-items-center md:grid">
              <User className="size-5" strokeWidth={1.75} />
            </Link>
            <button onClick={() => setOpen(true)} className="relative grid place-items-center" aria-label={`Open bag, ${count} items`}>
              <ShoppingBag className="size-5" strokeWidth={1.75} />
              {count > 0 && (
                <span className={`tabular absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-semibold ${light ? 'bg-cream text-ink' : 'bg-espresso text-cream'}`}>{count}</span>
              )}
            </button>
          </div>
        </div>
      </header>
      <SearchOverlay />
      <MobileMenu />
    </>
  )
}

export function MobileTabBar() {
  const lines = useCart((s) => s.lines)
  const setOpen = useCart((s) => s.setOpen)
  const count = cartCount(lines)
  const items = [
    { label: 'Home', icon: House, to: '/' },
    { label: 'Shop', icon: LayoutGrid, to: '/shop' },
    { label: 'Drops', icon: Timer, to: '/drops' },
    { label: 'Community', icon: Users, to: '/community' },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="App">
      <div className="grid grid-cols-5">
        {items.map(({ label, icon: Icon, to }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] ${isActive ? 'text-espresso' : 'text-ink/60'}`}>
            <Icon className="size-5" strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-ink/60">
          <span className="relative">
            <ShoppingBag className="size-5" strokeWidth={1.75} />
            {count > 0 && <span className="tabular absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-espresso px-1 text-[10px] font-semibold text-cream">{count}</span>}
          </span>
          Bag
        </button>
      </div>
    </nav>
  )
}
