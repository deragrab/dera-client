import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ProductImage } from '../../components/art'
import { adminApi, type AdminDrop } from '../api'
import { Button, Card, dateTime, Drawer, Field, inputCls, PageHead } from '../ui'

const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16)
}

function DropForm({ drop, onDone }: { drop: AdminDrop | null; onDone: () => void }) {
  const qc = useQueryClient()
  const { data: products = [] } = useQuery({ queryKey: ['admin', 'products'], queryFn: adminApi.products })
  const [f, setF] = useState({ name: drop?.name ?? '', description: drop?.description ?? '', opensAt: drop ? toLocalInput(drop.opensAt) : '', pieces: drop?.pieces ?? 100, products: drop?.products ?? [] })
  const [err, setErr] = useState('')
  const save = useMutation({
    mutationFn: () => adminApi.saveDrop(drop?._id ?? null, { ...f, opensAt: new Date(f.opensAt).toISOString() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'drops'] })
      qc.invalidateQueries({ queryKey: ['drop'] })
      onDone()
    },
    onError: (e) => setErr((e as Error).message),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (f.name.trim().length < 2) return setErr('Name the drop, like Drop 05: Lekki.')
    if (!f.opensAt) return setErr('Choose when the drop opens.')
    setErr('')
    save.mutate()
  }
  return (
    <form onSubmit={submit} className="space-y-5 p-6" noValidate>
      <Field label="Name" htmlFor="dn"><input id="dn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Drop 05: Lekki" className={inputCls} /></Field>
      <Field label="Description" htmlFor="dd"><textarea id="dd" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={inputCls} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Opens at" htmlFor="do" hint="Your computer's time zone. The store shows it in WAT."><input id="do" type="datetime-local" value={f.opensAt} onChange={(e) => setF({ ...f, opensAt: e.target.value })} className={inputCls} /></Field>
        <Field label="Numbered pieces" htmlFor="dp"><input id="dp" inputMode="numeric" value={f.pieces} onChange={(e) => setF({ ...f, pieces: Number(e.target.value.replace(/\D/g, '')) || 0 })} className={`${inputCls} tabular`} /></Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">Pieces in this drop</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {products.filter((p) => p.active !== false).map((p) => (
            <label key={p._id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink/10 p-2 has-[:checked]:border-espresso has-[:checked]:bg-espresso/[0.04]">
              <input type="checkbox" checked={f.products.includes(p._id)} onChange={() => setF({ ...f, products: f.products.includes(p._id) ? f.products.filter((x) => x !== p._id) : [...f.products, p._id] })} className="accent-espresso" />
              <span className="size-10 shrink-0 overflow-hidden rounded-lg"><ProductImage product={p} /></span>
              <span className="text-[14px]">{p.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {err && <p className="text-[13px] font-medium text-[#b42318]">{err}</p>}
      <div className="flex gap-3 border-t border-ink/10 pt-5">
        <Button disabled={save.isPending} className="px-6 py-3">{save.isPending ? 'Saving…' : drop ? 'Save drop' : 'Schedule drop'}</Button>
        <Button type="button" variant="quiet" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
}

function DropCard({ d, onEdit }: { d: AdminDrop; onEdit: () => void }) {
  const qc = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const send = useMutation({ mutationFn: () => adminApi.sendReminders(d._id), onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'drops'] }) })
  const upcoming = new Date(d.opensAt) > new Date()
  const total = d.reminders.email
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-ink/55">{upcoming ? 'Upcoming' : 'Opened'}, {dateTime(d.opensAt)}</p>
          <h2 className="font-condensed mt-1 text-[30px] font-extrabold leading-none">{d.name}</h2>
          <p className="mt-2 max-w-[60ch] text-[14px] text-ink/65">{d.description}</p>
        </div>
        <Button variant="ghost" onClick={onEdit}>Edit</Button>
      </div>
      <div className="mt-5 grid gap-4 border-t border-ink/10 pt-5 sm:grid-cols-3">
        <div>
          <p className="text-[13px] text-ink/55">Waiting for a reminder</p>
          <p className="tabular font-condensed text-[30px] font-bold leading-none">{total}</p>
          <p className="text-[13px] text-ink/55">By email</p>
        </div>
        <div>
          <p className="text-[13px] text-ink/55">Numbered pieces</p>
          <p className="tabular font-condensed text-[30px] font-bold leading-none">{d.pieces ?? '—'}</p>
        </div>
        <div className="flex flex-col items-start justify-end gap-2">
          {send.isSuccess ? (
            <p className="text-[14px] font-medium text-palm">Sent {send.data.sent} reminders.</p>
          ) : confirm ? (
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              Message {total} people now?
              <Button disabled={send.isPending} onClick={() => send.mutate()}>{send.isPending ? 'Sending…' : 'Send'}</Button>
              <Button variant="quiet" onClick={() => setConfirm(false)}>Not yet</Button>
            </div>
          ) : (
            <Button variant="ghost" disabled={!total} onClick={() => setConfirm(true)}>
              <BellRing className="size-4" /> Send reminders
            </Button>
          )}
          <p className="text-[12px] text-ink/50">Best sent about 15 minutes before opening.</p>
        </div>
      </div>
    </Card>
  )
}

export default function Drops() {
  const { data: drops = [] } = useQuery({ queryKey: ['admin', 'drops'], queryFn: adminApi.drops })
  const [edit, setEdit] = useState<AdminDrop | 'new' | null>(null)
  return (
    <div className="space-y-6">
      <PageHead title="Drops" body="Schedule limited releases. The countdown on the store and the Drops page follow the next drop here." actions={<Button onClick={() => setEdit('new')}><Plus className="size-4" /> Schedule drop</Button>} />
      <div className="space-y-4">
        {drops.map((d) => (
          <DropCard key={d._id} d={d} onEdit={() => setEdit(d)} />
        ))}
      </div>
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Schedule drop' : 'Edit drop'}>
        {edit && <DropForm key={edit === 'new' ? 'new' : edit._id} drop={edit === 'new' ? null : edit} onDone={() => setEdit(null)} />}
      </Drawer>
    </div>
  )
}
