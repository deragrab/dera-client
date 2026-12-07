import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useCurrency } from '../lib/stores'
import type { Currency } from '../lib/types'

const CURRENCIES: { code: Currency; name: string; symbol: string }[] = [
  { code: 'NGN', name: 'Nigerian naira', symbol: '₦' },
  { code: 'USD', name: 'US dollar', symbol: '$' },
  { code: 'GBP', name: 'British pound', symbol: '£' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'CAD', name: 'Canadian dollar', symbol: 'C$' },
]

const naira = (n: number) => `₦${n.toLocaleString('en-NG', { maximumFractionDigits: n < 10 ? 2 : 0 })}`
const updated = (iso: string) => {
  const d = new Date(iso)
  const today = new Date().toDateString() === d.toDateString()
  return today ? 'today' : d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

/**
 * The "show prices in" picker. A custom listbox rather than the browser's select, so it matches
 * the store, shows each currency's rate, and says that payment is always in naira.
 * Keyboard: arrows move, Enter picks, Escape closes.
 */
export function CurrencyPicker({ tone = 'light', placement = 'down', align = 'right' }: { tone?: 'light' | 'dark'; placement?: 'down' | 'up'; align?: 'left' | 'right' }) {
  const { currency, setCurrency, rates, fx } = useCurrency()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const wrap = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const current = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0]

  useEffect(() => {
    if (!open) return
    setActive(Math.max(0, CURRENCIES.findIndex((c) => c.code === currency)))
    list.current?.focus()
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open, currency])

  const choose = (c: Currency) => {
    setCurrency(c)
    setOpen(false)
    button.current?.focus()
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((i) => (i + 1) % CURRENCIES.length)
    else if (e.key === 'ArrowUp') setActive((i) => (i - 1 + CURRENCIES.length) % CURRENCIES.length)
    else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(CURRENCIES.length - 1)
    else if (e.key === 'Enter' || e.key === ' ') choose(CURRENCIES[active].code)
    else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false)
      if (e.key === 'Escape') button.current?.focus()
      return
    } else return
    e.preventDefault()
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Prices shown in ${current.name}. Change currency`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === 'ArrowDown' && (e.preventDefault(), setOpen(true))}
        className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 font-medium transition-colors ${tone === 'dark' ? 'hover:bg-cream/10' : 'hover:bg-ink/5'} ${open ? (tone === 'dark' ? 'bg-cream/10' : 'bg-ink/5') : ''}`}
      >
        <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12px] font-semibold ${tone === 'dark' ? 'bg-cream text-espresso-deep' : 'bg-espresso text-cream'}`}>{current.symbol}</span>
        {current.code}
        <ChevronDown className={`size-3.5 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={2.25} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: placement === 'down' ? -6 : 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: placement === 'down' ? -6 : 6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute z-[60] w-[300px] overflow-hidden rounded-2xl border border-ink/10 bg-cream text-ink shadow-[0_24px_60px_-20px_rgba(31,22,17,0.45)] ${placement === 'down' ? 'top-full mt-2 origin-top' : 'bottom-full mb-2 origin-bottom'} ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            <p id={`${id}-label`} className="px-4 pb-1 pt-3.5 text-[13px] font-semibold text-ink/60">
              Show prices in
            </p>
            <ul
              ref={list}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={`${id}-label`}
              aria-activedescendant={`${id}-${CURRENCIES[active].code}`}
              onKeyDown={onKey}
              className="px-1.5 pb-1.5 focus:outline-none"
            >
              {CURRENCIES.map((c, i) => {
                const selected = c.code === currency
                return (
                  <li
                    key={c.code}
                    id={`${id}-${c.code}`}
                    role="option"
                    aria-selected={selected}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => choose(c.code)}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 ${i === active ? 'bg-ink/[0.06]' : ''}`}
                  >
                    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${selected ? 'bg-espresso text-cream' : 'bg-ink/[0.07] text-ink/80'}`}>{c.symbol}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold leading-tight">{c.name}</span>
                      <span className="tabular block text-[12px] text-ink/55">{c.code === 'NGN' ? 'What you pay in' : `${c.symbol}1 = ${naira(rates[c.code])}`}</span>
                    </span>
                    {selected && <Check className="size-4 shrink-0 text-espresso" strokeWidth={2.5} aria-hidden />}
                  </li>
                )
              })}
            </ul>
            <div className="border-t border-ink/10 bg-ink/[0.03] px-4 py-3 text-[12px] leading-relaxed text-ink/60">
              {/* You always pay in naira, and your bank converts it. Prices in other currencies are a guide. */}
              {fx.source === 'live' && fx.updatedAt ? (
                <>
                  {' '}
                  <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
                    Rates by Exchange Rate
                  </a>
                  , updated {updated(fx.updatedAt)}.
                </>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
