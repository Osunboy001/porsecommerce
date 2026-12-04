import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Lock, Mail, MapPin, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { customerFetch, setCustomerToken } from '../lib/customer-api'

const inputClass = 'w-full rounded-xl border border-black/10 bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-100'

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
      const body = isSignup ? form : { email: form.email, password: form.password }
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
