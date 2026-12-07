import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Download, Search, Send, Star, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { GarmentArt } from '../../components/art'
import { useStaffAuth } from '../../lib/stores'
import { getSocket } from '../../lib/socket'
import { adminApi, type AdminPost, type ChatMsg } from '../api'
import { ago, Button, Card, Empty, inputCls, money, PageHead } from '../ui'

/* ── Community moderation ─────────────────────────── */
export function Community() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<AdminPost['status']>('pending')
  const { data: posts = [], isLoading } = useQuery({ queryKey: ['admin', 'posts', tab], queryFn: () => adminApi.posts(tab) })
  const m = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof adminApi.moderate>[1] }) => adminApi.moderate(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'posts'] })
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] })
      qc.invalidateQueries({ queryKey: ['community'] })
    },
  })
  return (
    <div className="space-y-6">
      <PageHead title="Community" body="Customer fits wait here until someone approves them. Featured fits lead the community page and the homepage strip." />
      <div className="flex gap-1.5">
        {(['pending', 'approved', 'rejected'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${tab === t ? 'bg-espresso text-cream' : 'text-ink/65 hover:bg-ink/5'}`}>
            {t === 'pending' ? 'To review' : t === 'approved' ? 'Live' : 'Rejected'}
          </button>
        ))}
      </div>
      {isLoading ? (
        <p className="text-ink/50">Loading…</p>
      ) : !posts.length ? (
        <Card><Empty title={tab === 'pending' ? 'All caught up' : 'Nothing here'} body={tab === 'pending' ? 'New fits from customers appear here for review.' : 'Posts you move here will show up in this list.'} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {posts.map((p) => (
            <Card key={p._id} className="overflow-hidden">
              <div className="relative aspect-[4/5]" style={{ background: p.art?.bg ?? '#ebe3d6' }}>
                {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-full w-full object-cover" /> : p.art && <GarmentArt garment={p.art.garment} fill={p.art.fill} className="absolute inset-[14%] h-[72%] w-[72%]" />}
                {p.featured && <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[12px] font-semibold"><Star className="size-3.5 fill-current" /> Featured</span>}
              </div>
              <div className="space-y-2 p-4">
                <p className="text-[14px] font-semibold">{p.handle} <span className="font-normal text-ink/55">{p.place}</span></p>
                {p.caption && <p className="text-[14px]">{p.caption}</p>}
                <p className="text-[12px] text-ink/50">{p.products[0]?.name ?? 'No product tagged'}, {ago(p.createdAt)}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {p.status !== 'approved' && <Button onClick={() => m.mutate({ id: p._id, body: { status: 'approved' } })}><Check className="size-4" /> Approve</Button>}
                  {p.status !== 'rejected' && <Button variant="ghost" onClick={() => m.mutate({ id: p._id, body: { status: 'rejected' } })}><X className="size-4" /> Reject</Button>}
                  {p.status === 'approved' && <Button variant="quiet" onClick={() => m.mutate({ id: p._id, body: { featured: !p.featured } })}>{p.featured ? 'Unfeature' : 'Feature'}</Button>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Customers ────────────────────────────────────── */
export function Customers() {
  const [q, setQ] = useState('')
  const { data: customers = [], isLoading } = useQuery({ queryKey: ['admin', 'customers', q], queryFn: () => adminApi.customers(q) })
  const csv = adminApi.subscribersCsvUrl()
  const token = useStaffAuth((s) => s.token)
  const download = async () => {
    if (!csv) return
    const res = await fetch(csv, { headers: { Authorization: `Bearer ${token}` } })
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = 'dera-subscribers.csv'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="space-y-6">
      <PageHead
        title="Customers"
        body="Everyone who has paid for an order, guest or signed in, ranked by total spent."
        actions={<Button variant="ghost" onClick={download} disabled={!csv} title={csv ? undefined : 'Available when the backend is connected'}><Download className="size-4" /> Newsletter list (CSV)</Button>}
      />
      <label className="relative block w-full sm:w-72">
        <span className="sr-only">Search customers</span>
        <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/40" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" className={`${inputCls} pl-10`} />
      </label>
      <Card className="overflow-hidden">
        {isLoading ? (
          <p className="p-6 text-ink/50">Loading…</p>
        ) : !customers.length ? (
          <Empty title="No customers found" body="Customers appear here after their first paid order." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-[14px]">
              <thead>
                <tr className="border-b border-ink/10 text-left text-[12px] text-ink/55">
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Phone</th>
                  <th className="px-3 py-3 font-semibold">Country</th>
                  <th className="px-3 py-3 text-right font-semibold">Orders</th>
                  <th className="px-3 py-3 text-right font-semibold">Spent</th>
                  <th className="px-5 py-3 text-right font-semibold">Last order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[0.07]">
                {customers.map((c) => (
                  <tr key={c.email}>
                    <td className="px-5 py-3">
                      {c.name} {c.hasAccount && <span className="ml-1 rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-semibold">Account</span>}
                      <p className="text-[12px] text-ink/50">{c.email}</p>
                    </td>
                    <td className="px-3 py-3 text-ink/70">{c.phone}</td>
                    <td className="px-3 py-3 text-ink/70">{c.country}</td>
                    <td className="tabular px-3 py-3 text-right">{c.orders}</td>
                    <td className="tabular px-3 py-3 text-right font-medium">{money(c.spent)}</td>
                    <td className="px-5 py-3 text-right text-ink/60">{ago(c.lastOrderAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

/* ── Support inbox ────────────────────────────────── */
export function Inbox() {
  const qc = useQueryClient()
  const user = useStaffAuth((s) => s.user)
  const { data: convs = [] } = useQuery({ queryKey: ['admin', 'conversations'], queryFn: adminApi.conversations, refetchInterval: 15_000 })
  const [active, setActive] = useState<string | null>(null)
  const current = active ?? convs[0]?.conversationId ?? null
  const { data: msgs = [] } = useQuery({ queryKey: ['admin', 'messages', current], queryFn: () => adminApi.messages(current!), enabled: !!current })
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [msgs])

  // Live: new customer messages arrive in the agents room.
  useEffect(() => {
    const socket = getSocket('staff')
    if (!socket) return
    const on = () => {
      qc.invalidateQueries({ queryKey: ['admin', 'conversations'] })
      qc.invalidateQueries({ queryKey: ['admin', 'messages'] })
    }
    socket.on('chat:incoming', on)
    return () => {
      socket.off('chat:incoming', on)
    }
  }, [qc])

  const reply = useMutation({
    mutationFn: () => adminApi.reply(current!, text.trim(), user?.name ?? 'Dera'),
    onSuccess: (m: ChatMsg) => {
      qc.setQueryData<ChatMsg[]>(['admin', 'messages', current], (old = []) => [...old, m])
      qc.invalidateQueries({ queryKey: ['admin', 'conversations'] })
      setText('')
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim()) reply.mutate()
  }
  const label = (id: string) => (id.startsWith('user-') ? `Customer ${id.slice(5, 11)}` : `Guest ${id.slice(6, 12)}`)

  return (
    <div className="space-y-6">
      <PageHead title="Inbox" body="Messages from the store's support chat. Replies appear instantly in the customer's chat window." />
      <Card className="grid h-[640px] overflow-hidden md:grid-cols-[300px_1fr]">
        <ul className="overflow-y-auto border-b border-ink/10 md:border-b-0 md:border-r">
          {convs.length === 0 && <Empty title="No conversations" body="When a customer opens the chat and writes, it shows here." />}
          {convs.map((c) => (
            <li key={c.conversationId}>
              <button onClick={() => setActive(c.conversationId)} className={`w-full border-b border-ink/[0.06] px-4 py-3 text-left ${current === c.conversationId ? 'bg-espresso/[0.06]' : 'hover:bg-ink/[0.02]'}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold">{label(c.conversationId)}</span>
                  <span className="text-[12px] text-ink/50">{ago(c.lastAt)}</span>
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  {c.lastFrom === 'customer' && <span className="size-2 shrink-0 rounded-full bg-sand" aria-label="Waiting for a reply" />}
                  <span className="truncate text-[13px] text-ink/65">{c.lastText}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex min-h-0 flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {msgs.map((m) => (
              <div key={m._id} className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-[14px] ${m.from === 'customer' ? 'rounded-bl-md bg-cream-dim' : 'ml-auto rounded-br-md bg-espresso text-cream'}`}>
                {m.from !== 'customer' && <p className="mb-0.5 text-[11px] font-semibold opacity-70">{m.agentName ?? 'Dera'}</p>}
                {m.text}
                <p className={`mt-1 text-[11px] ${m.from === 'customer' ? 'text-ink/45' : 'text-cream/60'}`}>{ago(m.createdAt)}</p>
              </div>
            ))}
            <div ref={end} />
          </div>
          {current && (
            <form onSubmit={submit} className="flex gap-2 border-t border-ink/10 p-3">
              <label htmlFor="reply" className="sr-only">Reply</label>
              <input id="reply" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" className={inputCls} />
              <Button disabled={!text.trim() || reply.isPending} aria-label="Send reply"><Send className="size-4" /> Send</Button>
            </form>
          )}
        </div>
      </Card>
    </div>
  )
}
