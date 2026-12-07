import { useMoney } from '../lib/stores'
import type { PriceInfo } from '../lib/sale'

/** Current price, the struck original next to it, and a "−20%" chip when something is discounted. */
export function PriceTag({ info, size = 'sm', chip = true, className = '' }: { info: PriceInfo; size?: 'sm' | 'lg'; chip?: boolean; className?: string }) {
  const money = useMoney()
  const lg = size === 'lg'
  if (!info.was) return <span className={`tabular ${lg ? 'text-[22px] font-semibold' : ''} ${className}`}>{money(info.price)}</span>
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`}>
      <span className={`tabular text-sale ${lg ? 'text-[22px] font-semibold' : 'font-semibold'}`}>{money(info.price)}</span>
      <s className={`tabular text-ink/45 ${lg ? 'text-[17px]' : 'text-[0.9em]'}`}>
        <span className="sr-only">Was </span>
        {money(info.was)}
      </s>
      {chip && info.off ? <span className={`tabular rounded-full bg-sale/10 px-1.5 font-semibold text-sale ${lg ? 'text-[14px] py-0.5' : 'text-[12px]'}`}>−{info.off}%</span> : null}
    </span>
  )
}
