import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail, Store, UserRound } from 'lucide-react'
import { sellerFetch, setSellerToken } from '../lib/seller-api'

const inputClass = 'w-full rounded-xl border border-black/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-100'
const emptyForm = { name: '', ownerName: '', email: '', phone: '', password: '' }

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-muted">{label}</span>
      {children}
    </label>
  )
}

export default function SellerAuth({ mode }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyForm)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const isSignup = mode === 'signup'

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (isSignup) {
        await sellerFetch('/signup', { method: 'POST', body: form })
        setSubmitted(true)
      } else {
        const data = await sellerFetch('/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        })
        setSellerToken(data.token)
        navigate('/seller', { replace: true })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_minmax(0,430px)] lg:items-center">
        <section>
          <span className="inline-flex items-center gap-2 rounded-full bg-purple-50 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-purple-700">
            <Store size={13} /> Seller portal
          </span>
          <h1 className="mt-5 max-w-lg font-display text-4xl font-bold leading-tight text-ink sm:text-5xl">
            {isSignup ? 'Start selling on porsecommerce.' : 'Welcome back, seller.'}
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted">
            {isSignup
              ? 'Create your seller account and our team will review your application. Once approved, you can add products and reach shoppers across the marketplace.'
              : 'Sign in to check your application status and manage your seller profile.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
            {[
              ['01', 'Create your account'],
              ['02', 'Admin reviews application'],
              ['03', 'List products and sell'],
            ].map(([step, label]) => (
              <div key={step} className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-xs font-bold text-white">{step}</span>
                <span className="text-xs font-semibold text-ink">{label}</span>
              </div>
            ))}
          </div>
          <Link to="/" className="mt-10 inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-ink">
            <ArrowLeft size={14} /> Back to storefront
          </Link>
        </section>

        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-8">
          {submitted ? (
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={26} />
              </span>
              <h2 className="mt-5 font-display text-2xl font-bold text-ink">Application submitted</h2>
              <p className="mt-2 text-sm text-muted">
                We’ll review <span className="font-semibold text-ink">{form.name}</span> shortly. You can sign in any time to check your status.
              </p>
              <Link to="/seller/login" className="btn-primary mt-6 w-full">Go to seller sign in</Link>
              <p className="mt-4 text-xs text-muted">Used a different email? <Link to="/seller/signup" onClick={() => { setForm(emptyForm); setSubmitted(false) }} className="font-semibold text-purple-700 hover:underline">Start another application</Link></p>
            </div>
          ) : (
            <>
              <h2 className="font-display text-2xl font-bold text-ink">{isSignup ? 'Become a seller' : 'Seller sign in'}</h2>
              <p className="mt-1.5 text-sm text-muted">
                {isSignup ? 'Applications start as pending until approved.' : 'Use the email you registered with.'}
              </p>

              <form onSubmit={submit} className="mt-7 space-y-4">
                {isSignup && (
                  <>
                    <Field label="Store name">
                      <input required value={form.name} onChange={update('name')} placeholder="e.g. Terra Home" autoComplete="organization" className={inputClass} />
                    </Field>
                    <Field label="Owner name">
                      <div className="relative">
                        <UserRound size={16} className="absolute left-3.5 top-3.5 text-muted" />
                        <input required value={form.ownerName} onChange={update('ownerName')} placeholder="Your full name" autoComplete="name" className={`${inputClass} pl-10`} />
                      </div>
                    </Field>
                  </>
                )}

                <Field label="Email address">
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input type="email" required value={form.email} onChange={update('email')} placeholder="you@example.com" autoComplete="email" className={`${inputClass} pl-10`} />
                  </div>
                </Field>

                {isSignup && (
                  <Field label="Phone number (optional)">
                    <input value={form.phone} onChange={update('phone')} placeholder="+234 800 000 0000" autoComplete="tel" className={inputClass} />
                  </Field>
                )}

                <Field label="Password">
                  <div className="relative">
                    <Lock size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={isSignup ? 8 : undefined}
                      value={form.password}
                      onChange={update('password')}
                      placeholder={isSignup ? 'At least 8 characters' : '••••••••'}
                      autoComplete={isSignup ? 'new-password' : 'current-password'}
                      className={`${inputClass} pl-10 pr-11`}
                    />
                    <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label="Toggle password visibility" className="absolute right-3 top-3 text-muted hover:text-ink">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </Field>

                {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</p>}

                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {busy ? 'Please wait…' : isSignup ? 'Submit application' : 'Sign in'}
                </button>
              </form>

              <p className="mt-6 text-center text-xs text-muted">
                {isSignup ? 'Already applied? ' : 'New to porsecommerce? '}
                <Link to={isSignup ? '/seller/login' : '/seller/signup'} className="font-semibold text-purple-700 hover:underline">
                  {isSignup ? 'Sign in' : 'Become a seller'}
                </Link>
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
