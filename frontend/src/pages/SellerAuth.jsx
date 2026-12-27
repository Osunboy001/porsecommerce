import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck, Store, UserRound } from 'lucide-react'
import { sellerFetch, setSellerToken } from '../lib/seller-api'
import TurnstileWidget from '../components/TurnstileWidget'

const inputClass = 'w-full rounded-xl border border-black/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-100'
const emptyForm = { name: '', ownerName: '', email: '', phone: '', password: '' }

function SellerAuthArt() {
  return (
    <svg viewBox="0 0 480 360" fill="none" xmlns="http://www.w3.org/2000/svg" className="mx-auto h-auto w-full max-w-md" role="img" aria-label="Seller store illustration">
      <circle cx="240" cy="180" r="150" fill="#EDE7FF" />
      <circle cx="240" cy="180" r="116" fill="#FFFFFF" fillOpacity="0.45" />
      <circle cx="382" cy="86" r="20" fill="#FFAB6B" />
      <circle cx="96" cy="270" r="9" fill="#7C4DFF" fillOpacity="0.35" />
      <ellipse cx="240" cy="330" rx="150" ry="16" fill="#2C1268" fillOpacity="0.12" />

      <rect x="126" y="150" width="228" height="150" rx="16" fill="#FFFFFF" stroke="#D9CCFF" strokeWidth="3" />
      <path d="M126 166c0-8.8 7.2-16 16-16h196c8.8 0 16 7.2 16 16v34H126v-34z" fill="#7C4DFF" />
      <path d="M126 200h228" stroke="#D9CCFF" strokeWidth="3" />
      <rect x="150" y="176" width="36" height="24" rx="6" fill="#FFFFFF" fillOpacity="0.25" />
      <rect x="200" y="176" width="36" height="24" rx="6" fill="#FFFFFF" fillOpacity="0.25" />
      <rect x="250" y="176" width="36" height="24" rx="6" fill="#FFFFFF" fillOpacity="0.25" />
      <rect x="300" y="176" width="30" height="24" rx="6" fill="#FFFFFF" fillOpacity="0.25" />

      <rect x="152" y="236" width="72" height="64" rx="10" fill="#EDE7FF" />
      <rect x="160" y="244" width="56" height="20" rx="5" fill="#FFFFFF" />
      <circle cx="188" cy="282" r="6" fill="#FF6B00" />

      <rect x="248" y="228" width="84" height="72" rx="10" fill="#5122BE" />
      <path d="M270 264h40" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M290 244v40" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />

      <g transform="translate(318 118)">
        <circle cx="28" cy="28" r="28" fill="#FF6B00" />
        <path d="M18 28l7 7 13-15" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      <path d="M96 132l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10z" fill="#FFAB6B" />
      <path d="M402 246l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="#7C4DFF" fillOpacity="0.7" />
    </svg>
  )
}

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
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const isSignup = mode === 'signup'

  // 6-digit email confirmation step
  const [verify, setVerify] = useState(null) // { email, sent }
  const [code, setCode] = useState('')
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [resendBusy, setResendBusy] = useState(false)
  const [resendMessage, setResendMessage] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  function startVerification(email, sent) {
    setVerify({ email, sent })
    setCode('')
    setVerifyError('')
    setResendMessage('')
    setCooldown(60)
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const turnstileField = turnstileToken ? { turnstileToken } : {}
      if (isSignup) {
        const data = await sellerFetch('/signup', { method: 'POST', body: { ...form, ...turnstileField } })
        if (data.verificationRequired) {
          startVerification(data.email ?? form.email.trim(), Boolean(data.verificationEmailSent))
          return
        }
        setSubmitted(true)
      } else {
        const data = await sellerFetch('/login', {
          method: 'POST',
          body: { email: form.email, password: form.password, ...turnstileField },
        })
        setSellerToken(data.token)
        navigate('/seller', { replace: true })
      }
    } catch (err) {
      if (err.data?.requiresVerification) {
        startVerification(err.data.email ?? form.email.trim(), Boolean(err.data.verificationEmailSent))
        return
      }
      setError(err.message)
    } finally {
      setTurnstileToken('')
      setTurnstileResetKey((key) => key + 1)
      setBusy(false)
    }
  }

  async function submitCode(event) {
    event.preventDefault()
    setVerifyBusy(true)
    setVerifyError('')
    try {
      const data = await sellerFetch('/verify-code', {
        method: 'POST',
        body: { email: verify.email, code },
      })
      setSellerToken(data.token)
      navigate('/seller', { replace: true })
    } catch (err) {
      setVerifyError(err.message)
    } finally {
      setVerifyBusy(false)
    }
  }

  async function resendCode() {
    setResendBusy(true)
    setResendMessage('')
    try {
      const data = await sellerFetch('/verify-code/resend', {
        method: 'POST',
        body: { email: verify.email },
      })
      setResendMessage('A new code is on its way. Check your inbox.')
      setCooldown(data.verificationEmailSent === false ? 15 : 60)
    } catch (err) {
      setResendMessage(err.message)
      if (err.status === 429) setCooldown(30)
    } finally {
      setResendBusy(false)
    }
  }

  if (verify) {
    return (
      <main className="mx-auto max-w-xl px-5 py-14 sm:px-8 lg:py-20">
        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-9">
          <button
            type="button"
            onClick={() => { setVerify(null); setError(''); }}
            className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
          >
            <ArrowLeft size={14} /> Back
          </button>

          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-purple-50 text-purple-700">
            <ShieldCheck size={28} />
          </span>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-ink">Confirm your email</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            We sent a 6-digit code to <strong className="text-ink">{verify.email}</strong>. Enter it below
            to confirm your seller account and continue your application.
          </p>
          {!verify.sent && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              We couldn’t send the email just now. Tap “Resend code” below.
            </p>
          )}

          <form onSubmit={submitCode} className="mt-6">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-muted">6-digit code</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full rounded-xl border border-black/10 bg-white px-4 py-4 text-center font-accent text-2xl font-bold tracking-[0.6em] text-ink outline-none transition placeholder:text-slate-300 focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
              />
            </label>

            {verifyError && <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{verifyError}</p>}
            {resendMessage && <p className="mt-3 rounded-xl bg-purple-50 px-3.5 py-2.5 text-xs font-medium text-purple-800">{resendMessage}</p>}

            <button type="submit" disabled={verifyBusy || code.length !== 6} className="btn-primary mt-4 w-full">
              {verifyBusy ? 'Verifying…' : 'Verify & continue'}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-muted">Didn’t get the code?</span>
            <button
              type="button"
              onClick={resendCode}
              disabled={resendBusy || cooldown > 0}
              className="font-semibold text-purple-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
            >
              {resendBusy ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </section>
      </main>
    )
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
          <div className="mt-10 hidden max-w-lg lg:block">
            <SellerAuthArt />
          </div>
          <Link to="/" className="mt-8 inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-ink">
            <ArrowLeft size={14} /> Back to storefront
          </Link>
        </section>

        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-8">
          {submitted ? (
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={26} />
              </span>
              <h2 className="mt-5 font-display text-2xl font-bold text-ink">Email confirmed</h2>
              <p className="mt-2 text-sm text-muted">
                Your email is verified and <span className="font-semibold text-ink">{form.name}</span>’s application is in. Our team will review it shortly. You can sign in any time to check your status.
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

                <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileResetKey} />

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
