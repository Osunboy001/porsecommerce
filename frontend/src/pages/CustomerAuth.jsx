import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Lock, Mail, MapPin, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { customerFetch, setCustomerToken } from '../lib/customer-api'
import TurnstileWidget from '../components/TurnstileWidget'

const inputClass = 'w-full rounded-xl border border-black/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-100'

function AuthArt() {
  return (
    <svg viewBox="0 0 480 420" fill="none" xmlns="http://www.w3.org/2000/svg" className="mx-auto h-auto w-full max-w-md" role="img" aria-label="Person shopping illustration">
      <circle cx="240" cy="210" r="170" fill="#EDE7FF" />
      <circle cx="240" cy="210" r="132" fill="#FFFFFF" fillOpacity="0.45" />
      <circle cx="388" cy="96" r="22" fill="#FFAB6B" />
      <circle cx="92" cy="118" r="10" fill="#7C4DFF" fillOpacity="0.35" />
      <circle cx="404" cy="286" r="8" fill="#FF6B00" fillOpacity="0.7" />
      <ellipse cx="240" cy="372" rx="150" ry="18" fill="#2C1268" fillOpacity="0.12" />

      <path d="M150 350c0-62 40-102 90-102s90 40 90 102" fill="#FF6B00" />
      <rect x="222" y="220" width="36" height="42" rx="18" fill="#F2B08C" />
      <circle cx="240" cy="186" r="56" fill="#F7C3A3" />
      <circle cx="186" cy="191" r="10" fill="#F2B08C" />
      <circle cx="294" cy="191" r="10" fill="#F2B08C" />

      <path d="M184 185c0-38 24-64 56-64s56 26 56 64c-8-7-14-22-17-34-14 12-30 18-50 18-15 0-29-4-40-12-2 12-3 20-5 28z" fill="#5122BE" />
      <ellipse cx="208" cy="203" rx="9" ry="5" fill="#FF8A3D" fillOpacity="0.35" />
      <ellipse cx="272" cy="203" rx="9" ry="5" fill="#FF8A3D" fillOpacity="0.35" />
      <circle cx="222" cy="189" r="5" fill="#2C1268" />
      <circle cx="258" cy="189" r="5" fill="#2C1268" />
      <circle cx="224" cy="187" r="1.6" fill="#FFFFFF" />
      <circle cx="260" cy="187" r="1.6" fill="#FFFFFF" />
      <path d="M224 208c5 7 11 10 16 10s11-3 16-10" stroke="#2C1268" strokeWidth="4" strokeLinecap="round" />

      <g transform="translate(286 258)">
        <path d="M0 0h92l-10 82a10 10 0 01-10 9H20a10 10 0 01-10-9L0 0z" fill="#7C4DFF" />
        <path d="M24 0V-20a22 22 0 0144 0V0" stroke="#5122BE" strokeWidth="6" strokeLinecap="round" />
        <rect x="18" y="28" width="56" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.35" />
        <rect x="24" y="46" width="44" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.25" />
      </g>

      <circle cx="292" cy="332" r="16" fill="#F7C3A3" />
      <circle cx="150" cy="344" r="16" fill="#F7C3A3" />

      <g transform="translate(108 248)">
        <rect x="0" y="0" width="86" height="58" rx="10" fill="#FFFFFF" stroke="#D9CCFF" strokeWidth="2.5" />
        <path d="M0 10h86" stroke="#D9CCFF" strokeWidth="2.5" />
        <circle cx="43" cy="36" r="10" fill="#FF6B00" />
        <path d="M39 36l3 3 6-7" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      <path d="M96 190l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10z" fill="#FFAB6B" />
      <path d="M392 214l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="#7C4DFF" fillOpacity="0.7" />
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

const empty = {
  firstName: '', lastName: '', email: '', phone: '',
  address: '', city: '', state: '', country: '', password: '',
}

export default function CustomerAuth({ mode }) {
  const navigate = useNavigate()
  const isSignup = mode === 'signup'
  const [form, setForm] = useState(empty)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)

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
    return (e) => setForm((c) => ({ ...c, [field]: e.target.value }))
  }

  function startVerification(email, sent) {
    setVerify({ email, sent })
    setCode('')
    setVerifyError('')
    setResendMessage('')
    // A code was just sent on signup / blocked login, so briefly lock resend.
    setCooldown(60)
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const path = isSignup ? '/register' : '/login'
      const body = {
        ...(isSignup ? form : { email: form.email, password: form.password }),
        ...(turnstileToken ? { turnstileToken } : {}),
      }
      const data = await customerFetch(path, { method: 'POST', body })

      if (isSignup || data.verificationRequired) {
        startVerification(data.email ?? form.email.trim(), Boolean(data.verificationEmailSent))
        return
      }

      setCustomerToken(data.token)
      navigate('/account', { replace: true })
    } catch (err) {
      if (err.data?.requiresVerification) {
        startVerification(err.data.email ?? form.email.trim(), Boolean(err.data.verificationEmailSent))
        return
      }
      setError(err.message)
    } finally {
      // Turnstile tokens are single-use, so give the visitor a fresh check.
      setTurnstileToken('')
      setTurnstileResetKey((key) => key + 1)
      setBusy(false)
    }
  }

  async function submitCode(e) {
    e.preventDefault()
    setVerifyBusy(true)
    setVerifyError('')
    try {
      const data = await customerFetch('/verify-code', {
        method: 'POST',
        body: { email: verify.email, code },
      })
      setCustomerToken(data.token)
      navigate('/account', { replace: true })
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
      const data = await customerFetch('/verify-code/resend', {
        method: 'POST',
        body: { email: verify.email },
      })
      setResendMessage('A new code is on its way. Check your inbox.')
      setCooldown(data.verificationEmailSent === false ? 15 : 60)
    } catch (err) {
      if (err.status === 429) {
        setResendMessage(err.message)
        setCooldown(30)
      } else {
        setResendMessage(err.message)
      }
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
            to confirm your account and continue.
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
      <div className="grid gap-10 lg:grid-cols-[1fr_minmax(0,520px)] lg:items-start">
        <section>
          <span className="inline-flex items-center gap-2 rounded-full bg-purple-50 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-purple-700">
            <UserRound size={13} /> Customer account
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-tight text-ink sm:text-5xl">
            {isSignup ? 'Create your account.' : 'Welcome back.'}
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted">
            {isSignup
              ? 'Register to track orders, save wishlist items, and get delivery updates. We’ll email a 6-digit code to confirm your address.'
              : 'Sign in to view your orders, wishlist, and account activity.'}
          </p>
          <div className="mt-8 hidden max-w-lg lg:block">
            <AuthArt />
          </div>
        </section>

        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-8">
          <h2 className="font-display text-2xl font-bold text-ink">{isSignup ? 'Sign up' : 'Sign in'}</h2>
          <form onSubmit={submit} className="mt-7 space-y-4">
            {isSignup && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name"><input required value={form.firstName} onChange={update('firstName')} className={inputClass} /></Field>
                <Field label="Last name"><input required value={form.lastName} onChange={update('lastName')} className={inputClass} /></Field>
              </div>
            )}

            <Field label="Email address">
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-3.5 text-muted" />
                <input type="email" required value={form.email} onChange={update('email')} className={`${inputClass} pl-10`} />
              </div>
            </Field>

            {isSignup && (
              <>
                <Field label="Phone number">
                  <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input required value={form.phone} onChange={update('phone')} className={`${inputClass} pl-10`} />
                  </div>
                </Field>
                <Field label="Address">
                  <div className="relative">
                    <MapPin size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input required value={form.address} onChange={update('address')} className={`${inputClass} pl-10`} />
                  </div>
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="City"><input required value={form.city} onChange={update('city')} className={inputClass} /></Field>
                  <Field label="State"><input required value={form.state} onChange={update('state')} className={inputClass} /></Field>
                  <Field label="Country"><input required value={form.country} onChange={update('country')} className={inputClass} /></Field>
                </div>
              </>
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
                  placeholder={isSignup ? 'Strong password required' : '••••••••'}
                  className={`${inputClass} pl-10 pr-11`}
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-3 text-muted hover:text-ink">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isSignup && <p className="mt-1.5 text-[11px] text-muted">Min 8 chars, uppercase, lowercase, number, special character.</p>}
              {!isSignup && (
                <div className="mt-1.5 text-right">
                  <Link to="/forgot-password" className="text-[11px] font-semibold text-purple-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
              )}
            </Field>

            <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileResetKey} />

            {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</p>}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-muted">
            {isSignup ? 'Already have an account? ' : 'New customer? '}
            <Link to={isSignup ? '/login' : '/signup'} className="font-semibold text-purple-700 hover:underline">
              {isSignup ? 'Sign in' : 'Create account'}
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}
