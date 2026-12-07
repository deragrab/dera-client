import type { Sale } from '../lib/sale'
import { useCountdown } from './useCountdown'

function Ends({ at }: { at: string }) {
  const t = useCountdown(new Date(at))
  if (t.done) return null
  const left = t.days > 0 ? `${t.days}d ${t.hours}h` : t.hours > 0 ? `${t.hours}h ${t.minutes}m` : `${t.minutes}m ${t.seconds}s`
  return <span className="tabular text-ink/60">, ends in {left}</span>
}

/** "Black Friday, 20% off, ends in 2d 4h" under the price on the product page. */
export function SaleNote({ sale }: { sale: Sale }) {
  return (
    <p className="mt-2 text-[14px] font-semibold text-sale">
      {sale.name}, {sale.percent}% off
      {sale.endsAt && <Ends at={sale.endsAt} />}
    </p>
  )
}
