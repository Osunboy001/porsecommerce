import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Camera, Pencil, Star } from 'lucide-react'
import { clearCustomerToken, customerFetch, getCustomerToken } from '../lib/customer-api'

function Stars({ value, onChange }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange?.(n)} className="text-ember-500" aria-label={`${n} star`}>
          <Star size={18} className={n <= value ? 'fill-ember-500 text-ember-500' : 'fill-black/10 text-black/10'} />
        </button>
      ))}
    </div>
  )
}

async function uploadImages(files) {
  const form = new FormData()
  for (const f of files) form.append('images', f)
  const token = getCustomerToken()
  const res = await fetch('/api/customers/uploads', { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error ?? 'Upload failed')
  return data.urls ?? []
}

export default function CustomerReviews() {
  const navigate = useNavigate()
  const [eligible, setEligible] = useState([])
  const [reviews, setReviews] = useState([])
  const [form, setForm] = useState({ productId: '', rating: 5, title: '', body: '', images: [] })
  const [editingId, setEditingId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  async function load() {
    const [e, r] = await Promise.all([customerFetch('/reviews/eligible'), customerFetch('/reviews')])
    setEligible(e)
    setReviews(r)
    if (!form.productId && e.find((x) => !x.review)) setForm((f) => ({ ...f, productId: e.find((x) => !x.review).productId }))
  }

  useEffect(() => {
    if (!getCustomerToken()) { navigate('/login', { replace: true }); return }
    load().catch((err) => { clearCustomerToken(); navigate('/login', { replace: true }); console.error(err) })
  }, []) // eslint-disable-line

  async function onFiles(e) {
    const files = Array.from(e.target.files || []).slice(0, 5)
    if (!files.length) return
    setBusy(true); setError('')
    try {
      const urls = await uploadImages(files)
      setForm((f) => ({ ...f, images: [...f.images, ...urls].slice(0, 5) }))
    } catch (err) { setError(err.message) } finally { setBusy(false); e.target.value = '' }
  }

  function startEdit(review) {
    setEditingId(review.id)
    setForm({ productId: review.productId, rating: review.rating, title: review.title || '', body: review.body || '', images: review.images || [] })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(''); setToast('')
    try {
      if (editingId) {
        await customerFetch(`/reviews/${editingId}`, { method: 'PATCH', body: { rating: form.rating, title: form.title, body: form.body, images: form.images } })
        setToast('Review updated')
      } else {
        await customerFetch('/reviews', { method: 'POST', body: form })
        setToast('Review submitted')
      }
      setEditingId(null)
      setForm({ productId: '', rating: 5, title: '', body: '', images: [] })
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const canReview = eligible.filter((p) => !p.review)
  const selected = eligible.find((p) => p.productId === form.productId)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-purple-700">My account</span>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">My Reviews and Ratings</h1>
          <p className="mt-1 text-sm text-muted">Rate purchased products, write reviews, upload images, and edit your reviews.</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
          <h2 className="font-display text-xl font-bold text-ink">{editingId ? 'Edit review' : 'Write a review'}</h2>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">Purchased product</span>
              <select disabled={!!editingId} value={form.productId} onChange={(e) => setForm((f) => ({ ...f, productId: e.target.value }))} className="w-full rounded-xl border border-black/10 px-3.5 py-3 text-sm" required>
                <option value="">Select product</option>
                {(editingId ? eligible : canReview).map((p) => <option key={p.productId} value={p.productId}>{p.name}</option>)}
              </select>
            </label>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-muted">Rating</span>
              <Stars value={form.rating} onChange={(rating) => setForm((f) => ({ ...f, rating }))} />
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">Title (optional)</span>
              <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-xl border border-black/10 px-3.5 py-3 text-sm" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">Review</span>
              <textarea required value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} rows={5} className="w-full rounded-xl border border-black/10 px-3.5 py-3 text-sm" />
            </label>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-muted">Product images (optional)</span>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-black/10 px-3 py-2 text-xs font-semibold text-ink hover:bg-purple-50">
                <Camera size={14} /> Upload images
                <input type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {form.images.map((url) => (
                  <div key={url} className="relative">
                    <img src={url} alt="" className="h-16 w-16 rounded-lg object-cover border border-black/10" />
                    <button type="button" onClick={() => setForm((f) => ({ ...f, images: f.images.filter((u) => u !== url) }))} className="absolute -right-1 -top-1 rounded-full bg-ink px-1.5 text-[10px] text-white">×</button>
                  </div>
                ))}
              </div>
            </div>
            {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</p>}
            {toast && <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">{toast}</p>}
            <div className="flex gap-2">
              <button disabled={busy || (!editingId && !form.productId)} className="btn-primary">{busy ? 'Saving…' : editingId ? 'Update review' : 'Submit review'}</button>
              {editingId && <button type="button" onClick={() => { setEditingId(null); setForm({ productId: '', rating: 5, title: '', body: '', images: [] }) }} className="btn-ghost">Cancel</button>}
            </div>
            {!editingId && canReview.length === 0 && <p className="text-xs text-muted">No eligible purchased products to review right now.</p>}
          </form>
        </section>

        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
          <h2 className="font-display text-xl font-bold text-ink">Previously submitted reviews</h2>
          <div className="mt-5 space-y-4">
            {reviews.length === 0 && <p className="text-sm text-muted">You have not submitted reviews yet.</p>}
            {reviews.map((r) => (
              <article key={r.id} className="rounded-2xl border border-black/[0.06] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{r.product?.name ?? 'Product'}</p>
                    <div className="mt-1 flex items-center gap-1">{[1,2,3,4,5].map((n)=><Star key={n} size={13} className={n<=r.rating?'fill-ember-500 text-ember-500':'fill-black/10 text-black/10'} />)}</div>
                  </div>
                  <button onClick={() => startEdit(r)} className="btn-ghost py-1.5 px-2.5 text-xs"><Pencil size={13} /> Edit</button>
                </div>
                {r.title && <p className="mt-2 text-sm font-semibold text-ink">{r.title}</p>}
                <p className="mt-1 text-sm text-muted">{r.body}</p>
                {r.images?.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{r.images.map((url)=><img key={url} src={url} alt="" className="h-14 w-14 rounded-lg object-cover border border-black/10" />)}</div>}
                <p className="mt-2 text-[11px] text-muted">{new Date(r.createdAt).toLocaleDateString()} {r.updatedAt && r.updatedAt !== r.createdAt ? '(edited)' : ''}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
