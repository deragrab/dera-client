import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { naira } from '../lib/stores'
import type { OrderStatus } from '../lib/types'

export const money = naira

export function PageHead({ title, body, actions }: { title: string; body?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-condensed text-[40px] font-extrabold leading-none tracking-[-0.01em]">{title}</h1>
        {body && <p className="mt-2 max-w-[60ch] text-[15px] text-ink/65">{body}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-ink/[0.08] bg-[#fbf8f3] ${className}`}>{children}</div>
}

export function Button({ children, variant = 'primary', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'quiet' }) {
  const v = {
    primary: 'bg-espresso text-cream hover:bg-espresso-deep',
    ghost: 'border border-ink/15 hover:border-ink/40 bg-transparent',
    danger: 'border border-[#b42318]/30 text-[#b42318] hover:bg-[#b42318]/5',
    quiet: 'text-ink/70 hover:text-ink hover:bg-ink/5',
  }[variant]
  return (
    <button {...props} className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${v} ${className}`}>
      {children}
    </button>
  )
}

export const inputCls = 'w-full rounded-xl border border-ink/15 bg-white/60 px-3.5 py-2.5 text-[15px] focus:border-espresso focus:outline-none aria-[invalid=true]:border-[#b42318]'

export function Field({ label, htmlFor, hint, error, children, className = '' }: { label: string; htmlFor?: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-[12px] text-ink/55">{hint}</p>}
      {error && <p className="mt-1 text-[12px] font-medium text-[#b42318]">{error}</p>}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[14px]">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-espresso' : 'bg-ink/20'}`}>
        <span className={`absolute left-0 top-0.5 size-5 rounded-full bg-cream shadow transition-transform ${checked ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
      </button>
      {label}
    </label>
  )
}

export const STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  pending_payment: { label: 'Awaiting payment', cls: 'bg-ink/[0.06] text-ink/70' },
  paid: { label: 'To pack', cls: 'bg-[#f5e3c4] text-[#7a4a12]' },
  packed: { label: 'Packed', cls: 'bg-[#e8dccb] text-espresso' },
  dispatched: { label: 'With courier', cls: 'bg-[#dde3ea] text-[#2f4256]' },
  out_for_delivery: { label: 'Out for delivery', cls: 'bg-[#dde3ea] text-[#2f4256]' },
  delivered: { label: 'Delivered', cls: 'bg-palm/10 text-palm' },
  cancelled: { label: 'Cancelled', cls: 'bg-[#b42318]/10 text-[#b42318]' },
}

export function StatusPill({ status }: { status: OrderStatus }) {
  const s = STATUS[status]
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${s.cls}`}>{s.label}</span>
}

export function Drawer({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-espresso-deep/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute inset-y-0 right-0 flex w-full flex-col bg-cream ${wide ? 'max-w-[760px]' : 'max-w-[560px]'}`}
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
              <h2 className="text-[18px] font-semibold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full hover:bg-ink/5">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-[44ch] text-[14px] text-ink/60">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export const dateTime = (iso: string) => new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
