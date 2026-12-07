import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Plus, Trash2, UserCheck, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useStaffAuth } from '../../lib/stores'
import { adminApi, type StaffMember } from '../api'
import { ago, Button, Card, Drawer, Field, inputCls, PageHead } from '../ui'

const ROLES: { id: StaffMember['role']; label: string; body: string }[] = [
  { id: 'support', label: 'Support', body: 'Sales (no costs or profit), orders, products (no cost prices), campaigns, drops, community and inbox.' },
  { id: 'admin', label: 'Admin', body: 'Everything, including profit, customers, staff and settings.' },
]

/** A temporary password: three groups of four characters, without look-alikes like 0/O or 1/l. */
function tempPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzACDEFGHJKMNPQRTUVWXY2346789'
  const pick = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => chars[n % chars.length]).join('')
  return `${pick()}-${pick()}-${pick()}`
}

function AddStaff({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState({ name: '', email: '', password: tempPassword(), role: 'support' as StaffMember['role'] })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const add = useMutation({
    mutationFn: () => adminApi.addStaff(f),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'staff'] })
      onDone()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (f.name.trim().length < 2) errs.name = 'Enter their name.'
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) errs.email = 'Enter an email like name@example.com.'
    if (f.password.length < 8) errs.password = 'Use at least 8 characters.'
    setErrors(errs)
    if (!Object.keys(errs).length) add.mutate()
  }
  return (
    <form onSubmit={submit} className="space-y-5 p-6" noValidate>
      <Field label="Name" htmlFor="sn" error={errors.name}>
        <input id="sn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} aria-invalid={!!errors.name} autoComplete="off" />
      </Field>
      <Field label="Work email" htmlFor="sem" error={errors.email} hint="They sign in at /admin with this email.">
        <input id="sem" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={inputCls} aria-invalid={!!errors.email} autoComplete="off" />
      </Field>
      <Field label="Temporary password" htmlFor="spw" error={errors.password} hint="Send it to them privately. You can set a new one for them here at any time.">
        <div className="flex gap-2">
          <input id="spw" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={`${inputCls} font-mono`} aria-invalid={!!errors.password} autoComplete="new-password" />
          <Button type="button" variant="ghost" onClick={() => setF({ ...f, password: tempPassword() })}>New</Button>
        </div>
      </Field>
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">Role</legend>
        <div className="space-y-2">
          {ROLES.map((r) => (
            <label key={r.id} className={`flex gap-3 rounded-xl border p-3.5 ${f.role === r.id ? 'border-espresso bg-espresso/[0.04]' : 'border-ink/15'}`}>
              <input type="radio" name="role" checked={f.role === r.id} onChange={() => setF({ ...f, role: r.id })} className="mt-1 accent-espresso" />
              <span>
                <span className="block text-[14px] font-semibold">{r.label}</span>
                <span className="block text-[13px] text-ink/60">{r.body}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {add.error && <p className="rounded-xl bg-[#b42318]/5 px-4 py-3 text-[14px] text-[#b42318]">{(add.error as Error).message}</p>}
      <Button className="w-full py-3" disabled={add.isPending}>{add.isPending ? 'Adding…' : 'Add staff member'}</Button>
    </form>
  )
}

function Row({ m, me }: { m: StaffMember; me: boolean }) {
  const qc = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const [newPw, setNewPw] = useState<string | null>(null)
  const done = () => void qc.invalidateQueries({ queryKey: ['admin', 'staff'] })
  const update = useMutation({ mutationFn: (body: Parameters<typeof adminApi.updateStaff>[1]) => adminApi.updateStaff(m.id, body), onSuccess: done })
  const del = useMutation({ mutationFn: () => adminApi.deleteStaff(m.id), onSuccess: done })
  const err = (update.error ?? del.error) as Error | null

  return (
    <li className={`p-5 md:px-6 ${m.active ? '' : 'bg-ink/[0.025]'}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-[200px] flex-1">
          <p className="font-semibold">
            {m.name}
            {me && <span className="ml-2 rounded-full bg-ink/[0.07] px-2 py-0.5 text-[12px] font-semibold text-ink/70">You</span>}
          </p>
          <p className="text-[14px] text-ink/60">{m.email}</p>
        </div>
        <div className="w-[150px]">
          <label htmlFor={`role-${m.id}`} className="sr-only">Role for {m.name}</label>
          <select
            id={`role-${m.id}`}
            value={m.role}
            disabled={me || update.isPending}
            onChange={(e) => update.mutate({ role: e.target.value as StaffMember['role'] })}
            className={`${inputCls} py-2 text-[14px]`}
            title={me ? "You can't change your own role" : undefined}
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </div>
        <div className="w-[150px] text-[13px]">
          <p className={`inline-flex items-center gap-1.5 font-semibold ${m.active ? 'text-palm' : 'text-ink/55'}`}>
            <i className={`size-2 rounded-full ${m.active ? 'bg-palm' : 'bg-ink/30'}`} />
            {m.active ? 'Active' : 'Deactivated'}
          </p>
          <p className="text-ink/55">{m.lastLoginAt ? `Signed in ${ago(m.lastLoginAt)}` : 'Never signed in'}</p>
        </div>
        {!me && (
          <div className="flex flex-wrap gap-1">
            <Button variant="quiet" className="px-3 py-2 text-[13px]" disabled={update.isPending} onClick={() => update.mutate({ active: !m.active })}>
              {m.active ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
              {m.active ? 'Deactivate' : 'Reactivate'}
            </Button>
            <Button variant="quiet" className="px-3 py-2 text-[13px]" onClick={() => setNewPw(newPw === null ? tempPassword() : null)}>
              <KeyRound className="size-4" />
              New password
            </Button>
            <Button variant="quiet" className="px-3 py-2 text-[13px] text-[#b42318] hover:bg-[#b42318]/5 hover:text-[#b42318]" onClick={() => setConfirm(true)}>
              <Trash2 className="size-4" />
              Delete
            </Button>
          </div>
        )}
      </div>

      {newPw !== null && (
        <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-ink/[0.035] p-4">
          <Field label={`New password for ${m.name.split(' ')[0]}`} htmlFor={`pw-${m.id}`} className="min-w-[240px] flex-1" hint="They'll use it next time they sign in. Send it privately.">
            <input id={`pw-${m.id}`} value={newPw} onChange={(e) => setNewPw(e.target.value)} className={`${inputCls} font-mono`} autoComplete="new-password" />
          </Field>
          <Button disabled={newPw.length < 8 || update.isPending} onClick={() => update.mutate({ password: newPw }, { onSuccess: () => setNewPw(null) })}>Save password</Button>
          <Button variant="quiet" onClick={() => setNewPw(null)}>Cancel</Button>
        </div>
      )}

      {confirm && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#b42318]/5 p-4 text-[14px]">
          <p className="flex-1 text-[#7a1a12]">
            Delete {m.name}'s login for good? They lose access straight away. Orders and replies they handled keep their name.
            {m.active && ' To pause access instead, deactivate them.'}
          </p>
          <Button variant="danger" disabled={del.isPending} onClick={() => del.mutate()}>{del.isPending ? 'Deleting…' : 'Delete'}</Button>
          <Button variant="quiet" onClick={() => setConfirm(false)}>Keep</Button>
        </div>
      )}

      {err && <p className="mt-3 text-[13px] font-medium text-[#b42318]">{err.message}</p>}
      {update.isSuccess && update.variables?.password && <p className="mt-3 text-[13px] font-medium text-palm">Password changed.</p>}
    </li>
  )
}

/** Admin → Staff: add support or admin logins, change roles, deactivate and delete. */
export default function Staff() {
  const me = useStaffAuth((s) => s.user)
  const [adding, setAdding] = useState(false)
  const { data: staff, isLoading } = useQuery({ queryKey: ['admin', 'staff'], queryFn: adminApi.staff })
  const active = staff?.filter((m) => m.active).length ?? 0

  return (
    <div className="space-y-6">
      <PageHead
        title="Staff"
        body="Everyone who can sign in to this dashboard. Deactivating someone signs them out at once and keeps their login so you can turn it back on."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            Add staff
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-2">
        {ROLES.map((r) => (
          <Card key={r.id} className="p-4">
            <p className="text-[14px] font-semibold">{r.label}</p>
            <p className="mt-0.5 text-[13px] text-ink/60">{r.body}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 px-5 py-4 md:px-6">
          <h2 className="text-[17px] font-semibold">Team</h2>
          {staff && <p className="tabular text-[13px] text-ink/55">{active} active of {staff.length}</p>}
        </div>
        {isLoading ? (
          <p className="py-12 text-center text-ink/50">Loading staff…</p>
        ) : (
          <ul className="divide-y divide-ink/[0.07]">
            {staff?.map((m) => (
              <Row key={m.id} m={m} me={m.id === me?.id} />
            ))}
          </ul>
        )}
      </Card>

      <Drawer open={adding} onClose={() => setAdding(false)} title="Add staff">
        <AddStaff onDone={() => setAdding(false)} />
      </Drawer>
    </div>
  )
}
