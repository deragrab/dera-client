import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { useAuth, useMoney } from '../lib/stores'

export default function Account() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  useTitle(user ? 'Your account' : 'Sign in')
  const money = useMoney()
  const { data: orders, isLoading } = useQuery({ queryKey: ['my-orders', user?.id], queryFn: api.myOrders, enabled: !!user })
  const [params] = useSearchParams()

  // Signed out: sign in (or sign up) on its own page, then come back where they were heading.
  if (!user) {
    const next = params.get('next')
    return <Navigate to={`/join?mode=signin${next ? `&next=${encodeURIComponent(next)}` : ''}`} replace />
  }

  return (
    <div className="mx-auto max-w-[1000px] px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <h1 className="font-condensed text-[clamp(44px,6vw,80px)] font-extrabold leading-none tracking-[-0.02em]">{user ? `Hello, ${user.name.split(' ')[0]}` : 'Your account'}</h1>
      {!user ? null : (
        <div className="mt-10 grid gap-12 md:grid-cols-[1fr_280px]">
          <section>
            <h2 className="text-[20px] font-semibold">Your orders</h2>
            {isLoading ? (
              <p className="mt-4 text-ink/60">Loading your orders…</p>
            ) : !orders?.length ? (
              <div className="mt-4 rounded-[20px] bg-cream-dim p-6">
                <p className="font-semibold">No orders yet</p>
                <p className="mt-1 text-ink/60">When you place an order, it shows up here with live tracking.</p>
                <Link to="/shop" className="mt-4 inline-block font-semibold underline underline-offset-4">Shop new in</Link>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-ink/10 border-y border-ink/10">
                {orders.map((o) => (
                  <li key={o.orderNo}>
                    <Link to={`/track/${o.orderNo}`} className="flex items-center justify-between gap-4 py-4">
                      <span>
                        <span className="tabular block font-semibold">{o.orderNo}</span>
                        <span className="block text-[14px] text-ink/60">{o.items.map((i) => i.name).join(', ')}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[14px] font-medium">{o.statusLabel}</span>
                        <span className="tabular block text-[14px] text-ink/60">{money(o.total)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <aside className="h-fit rounded-[20px] bg-cream-dim p-6">
            <p className="font-semibold">{user.name}</p>
            <p className="text-[14px] text-ink/60">{user.email}</p>
            <button onClick={() => (navigate('/', { replace: true }), signOut())} className="mt-6 text-[15px] font-medium underline underline-offset-4">Sign out</button>
          </aside>
        </div>
      )}
    </div>
  )
}
