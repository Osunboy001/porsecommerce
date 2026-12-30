import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { UserRound } from 'lucide-react'
import { customerFetch } from '../lib/customer-api'
import { useTheme } from '../lib/theme-context'

export default function CustomerProfile() {
  const { customer, setCustomer } = useOutletContext() || {}
  const { theme, setTheme } = useTheme()
  const [form, setForm] = useState({
    firstName: '', lastName: '', phone: '', address: '', city: '', state: '', country: '',
  })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (customer) {
      setForm({
        firstName: customer.firstName || '',
        lastName: customer.lastName || '',
        phone: customer.phone || '',
        address: customer.address || '',
        city: customer.city || '',
        state: customer.state || '',
        country: customer.country || '',
      })
    }
  }, [customer])

  if (!customer) return <div className="py-20 text-center text-sm text-muted">Loading profile…</div>

  async function onSubmit(e) {
    e.preventDefault()
    setSaving(true); setMsg('')
    try {
      const res = await customerFetch('/me', { method: 'PATCH', body: form })
      if (setCustomer) setCustomer(res.customer)
      setMsg('Saved.')
    } catch (err) {
      setMsg(err?.message || 'Failed to save.')
    } finally { setSaving(false) }
  }

  return (
    <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
      <div className="flex items-center gap-2">
        <UserRound size={18} className="text-purple-700" />
        <h1 className="font-display text-2xl font-bold text-ink">Profile</h1>
      </div>
      <p className="mt-1 text-sm text-muted">
        {customer.email}
        <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${customer.emailVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
          {customer.emailVerified ? 'Verified' : 'Not verified'}
        </span>
      </p>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">First name<input required value={form.firstName} onChange={e => setForm(f => ({...f, firstName: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <label className="text-sm">Last name<input required value={form.lastName} onChange={e => setForm(f => ({...f, lastName: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <label className="text-sm">Phone<input required value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <label className="text-sm">Address<input required value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <label className="text-sm">City<input required value={form.city} onChange={e => setForm(f => ({...f, city: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <label className="text-sm">State<input required value={form.state} onChange={e => setForm(f => ({...f, state: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <label className="text-sm">Country<input required value={form.country} onChange={e => setForm(f => ({...f, country: e.target.value}))} className="mt-1 w-full rounded-xl border border-black/[0.08] px-3 py-2" /></label>
        <div className="sm:col-span-2 flex items-center gap-3">
          <button disabled={saving} className="rounded-full bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-60">{saving ? 'Saving…' : 'Save changes'}</button>
          {msg && <span className="text-sm text-muted">{msg}</span>}
        </div>
      </form>
      <p className="mt-4 text-xs text-muted">Joined: {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'} · Status: {customer.status}</p>

      <div className="mt-6 border-t border-black/[0.06] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Appearance</h2>
            <p className="text-xs text-muted">Choose Light or Dark mode on this device.</p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-canvas p-1">
            {['light', 'dark'].map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTheme(option)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                  theme === option ? 'bg-purple-600 text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
