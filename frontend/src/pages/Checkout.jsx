import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronRight, Lock, ShieldCheck, ShoppingBag } from 'lucide-react'
import { useCurrency } from '../lib/currency-context'

const FREE_SHIPPING_THRESHOLD_CENTS = 10000
const SHIPPING_CENTS = 699

const initialForm = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  country: 'Nigeria',
  note: '',
}

const inputClass =
  'mt-2 h-12 w-full rounded-2xl border border-black/[0.08] bg-canvas px-4 text-sm font-normal text-ink placeholder:text-muted/70 focus:border-purple-300 focus:outline-none focus:ring-4 focus:ring-purple-100'

function Field({ label, children }) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      {children}
    </label>
  )
}

function makeIdempotencyKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? `porse-${crypto.randomUUID()}`
    : `porse-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function Checkout({ items = [], onPay }) {
  const { currency, formatPrice } = useCurrency()
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submittingRef = useRef(false)
  const cartSignature = items.map((item) => `${item.slug}:${item.quantity}`).join('|')
  const attemptRef = useRef(null)
  if (!attemptRef.current || attemptRef.current.signature !== cartSignature) {
    attemptRef.current = { signature: cartSignature, key: makeIdempotencyKey() }
  }

  const subtotalCents = items.reduce(
    (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
    0,
  )
  const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_CENTS
  const totalCents = subtotalCents + shippingCents
  const totalUsd = totalCents / 100
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents)
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!items.length) {
      setError('Your bag is empty.')
      return
    }

    // Synchronous guard: state updates can lag behind rapid repeated clicks.
    if (submittingRef.current) return
    submittingRef.current = true
    setBusy(true)
    try {
      await onPay?.({
        customer: form,
        items,
        totalUsd,
        currency,
        idempotencyKey: attemptRef.current.key,
      })
    } catch (err) {
      if (err?.status === 409) {
        // Details changed or already paid: start a fresh attempt on next click.
        attemptRef.current = { signature: cartSignature, key: makeIdempotencyKey() }
      }
      setError(err?.message ?? 'Could not start payment. Please try again.')
    } finally {
      setBusy(false)
      submittingRef.current = false
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-5 pb-24 pt-6 sm:px-8 sm:pt-10">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
        <Link to="/" className="transition hover:text-ink">Home</Link>
        <ChevronRight size={13} />
        <span className="font-medium text-ink">Checkout</span>
      </nav>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ember-600">Secure checkout</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Complete your order</h1>
        </div>
        <Link to="/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold text-purple-700 hover:underline">
          <ArrowLeft size={15} /> Continue shopping
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="mt-10 rounded-4xl border border-black/[0.06] bg-white p-10 text-center shadow-soft">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-purple-50 text-purple-600">
            <ShoppingBag size={28} />
          </span>
          <h2 className="mt-6 font-display text-xl font-bold text-ink">Your bag is empty</h2>
          <p className="mt-2 text-sm text-muted">Add something you love before heading to checkout.</p>
          <Link to="/shop" className="btn-primary mt-7">
            Browse products <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          <form onSubmit={handleSubmit} className="rounded-4xl border border-black/[0.06] bg-white p-6 shadow-soft sm:p-8 lg:col-span-3">
            <div className="flex items-center gap-2 border-b border-black/[0.06] pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600 text-xs font-bold text-white">1</span>
              <h2 className="font-display text-lg font-bold text-ink">Contact details</h2>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Field label="Full name">
                <input required type="text" autoComplete="name" value={form.fullName} onChange={update('fullName')} placeholder="Amina Kolawole" className={inputClass} />
              </Field>
              <Field label="Email address">
                <input required type="email" autoComplete="email" value={form.email} onChange={update('email')} placeholder="you@example.com" className={inputClass} />
              </Field>
              <Field label="Phone number">
                <input required type="tel" autoComplete="tel" value={form.phone} onChange={update('phone')} placeholder="+234 800 000 0000" className={inputClass} />
              </Field>
            </div>

            <div className="mt-8 flex items-center gap-2 border-b border-black/[0.06] pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600 text-xs font-bold text-white">2</span>
              <h2 className="font-display text-lg font-bold text-ink">Delivery address</h2>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Field label="Street address">
                <input required type="text" autoComplete="street-address" value={form.address} onChange={update('address')} placeholder="14 Admiralty Way" className={`${inputClass} sm:col-span-2`} />
              </Field>
              <Field label="City">
                <input required type="text" autoComplete="address-level2" value={form.city} onChange={update('city')} placeholder="Lagos" className={inputClass} />
              </Field>
              <Field label="State / Region">
                <input required type="text" autoComplete="address-level1" value={form.state} onChange={update('state')} placeholder="Lagos" className={inputClass} />
              </Field>
              <Field label="Country">
                <select value={form.country} onChange={update('country')} className={inputClass}>
                  <option value="Nigeria">Nigeria</option>
                  <option value="Ghana">Ghana</option>
                  <option value="Kenya">Kenya</option>
                  <option value="South Africa">South Africa</option>
                  <option value="United States">United States</option>
                </select>
              </Field>
              <Field label="Delivery note (optional)">
                <input type="text" value={form.note} onChange={update('note')} placeholder="Landmark or instructions" className={inputClass} />
              </Field>
            </div>

            {error && (
              <p role="alert" className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">{error}</p>
            )}

            <button type="submit" disabled={busy} className="btn-primary mt-8 w-full">
              <Lock size={15} />
              {busy ? 'Starting payment…' : `Pay ${formatPrice(totalUsd)} with Flutterwave`}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted">
              <ShieldCheck size={14} className="text-purple-600" />
              You’ll be taken to Flutterwave to complete payment in {currency === 'NGN' ? 'Naira (₦)' : 'US Dollars ($)'}.
            </p>
          </form>

          <aside className="lg:col-span-2">
            <div className="sticky top-24 rounded-4xl border border-black/[0.06] bg-white p-6 shadow-soft sm:p-7">
              <div className="flex items-center justify-between border-b border-black/[0.06] pb-4">
                <h2 className="font-display text-lg font-bold text-ink">Order summary</h2>
                <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700">{currency}</span>
              </div>

              <ul className="mt-5 space-y-4">
                {items.map((item) => (
                  <li key={item.slug} className="flex gap-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-purple-50">
                      {item.image ? (
                        <img src={item.image} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ShoppingBag size={20} className="text-purple-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-ink">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{item.quantity} × {formatPrice(item.price)}</p>
                    </div>
                    <p className="font-accent text-sm font-bold text-ink">{formatPrice(item.price * item.quantity)}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-5 rounded-2xl bg-purple-50 px-4 py-3 text-xs font-medium text-purple-800">
                {remainingForFreeShipping > 0
                  ? `Add ${formatPrice(remainingForFreeShipping / 100)} more for free shipping.`
                  : 'You have unlocked free shipping.'}
              </div>

              <dl className="mt-5 space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">{itemCount} {itemCount === 1 ? 'item' : 'items'} · Subtotal</dt>
                  <dd className="font-medium text-ink">{formatPrice(subtotalCents / 100)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">Shipping</dt>
                  <dd className="font-medium text-ink">{shippingCents ? formatPrice(shippingCents / 100) : 'Free'}</dd>
                </div>
                <div className="flex items-center justify-between border-t border-black/[0.07] pt-3 text-base font-bold text-ink">
                  <dt>Total</dt>
                  <dd className="font-accent">{formatPrice(totalUsd)}</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      )}
    </main>
  )
}
