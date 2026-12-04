import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { customerFetch } from '../lib/customer-api'

const inputClass = 'w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-100'

function ForgotPasswordArt() {
  return (
    <svg viewBox="0 0 480 430" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-auto w-full" role="img" aria-label="A friendly cartoon person holding a large envelope">
      <defs>
        <linearGradient id="fp-shirt" x1="150" y1="250" x2="340" y2="380" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFAB6B" />
          <stop offset="1" stopColor="#FF6B00" />
        </linearGradient>
        <linearGradient id="fp-hair" x1="184" y1="124" x2="300" y2="240" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3E1A91" />
          <stop offset="1" stopColor="#6631E8" />
        </linearGradient>
        <linearGradient id="fp-envelope" x1="130" y1="250" x2="350" y2="390" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EDE7FF" />
        </linearGradient>
        <linearGradient id="fp-blob" x1="90" y1="60" x2="400" y2="400" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9E74FF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#5122BE" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle cx="240" cy="212" r="186" fill="url(#fp-blob)" />
      <circle cx="240" cy="212" r="150" fill="#ffffff" opacity="0.10" />
      <circle cx="386" cy="92" r="26" fill="#FFAB6B" opacity="0.9" />
      <circle cx="404" cy="132" r="9" fill="#FFE8D2" opacity="0.8" />
      <circle cx="82" cy="120" r="13" fill="#FFFFFF" opacity="0.35" />
      <circle cx="104" cy="300" r="8" fill="#FFCDA4" opacity="0.7" />

      <ellipse cx="240" cy="392" rx="158" ry="20" fill="#2C1268" opacity="0.35" />

      <path d="M148 356c0-64 41-106 92-106s92 42 92 106" fill="url(#fp-shirt)" />
      <rect x="222" y="222" width="36" height="44" rx="18" fill="#F2B08C" />
      <circle cx="240" cy="188" r="57" fill="#F7C3A3" />
      <circle cx="185" cy="193" r="10" fill="#F2B08C" />
      <circle cx="295" cy="193" r="10" fill="#F2B08C" />

      <path
        d="M183 187c0-38 25-65 57-65s57 27 57 65c-8-7-14-23-17-35-14 12-31 18-52 18-15 0-29-4-40-12-2 13-3 21-5 29z"
        fill="url(#fp-hair)"
      />

      <ellipse cx="207" cy="205" rx="9" ry="5" fill="#FF8A3D" opacity="0.35" />
      <ellipse cx="273" cy="205" rx="9" ry="5" fill="#FF8A3D" opacity="0.35" />
      <circle cx="221" cy="191" r="5" fill="#2C1268" />
      <circle cx="259" cy="191" r="5" fill="#2C1268" />
      <circle cx="223" cy="189" r="1.6" fill="#FFFFFF" />
      <circle cx="261" cy="189" r="1.6" fill="#FFFFFF" />
      <path d="M224 209c5 7 11 10 16 10s11-3 16-10" stroke="#2C1268" strokeWidth="4" strokeLinecap="round" />

      <g transform="rotate(-7 240 316)">
        <rect x="128" y="258" width="224" height="146" rx="18" fill="url(#fp-envelope)" stroke="#D9CCFF" strokeWidth="3" />
        <path d="M132 274l108 74 108-74" stroke="#BFA6FF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M132 386l72-66M348 386l-72-66" stroke="#D9CCFF" strokeWidth="3" strokeLinecap="round" />
        <rect x="196" y="300" width="88" height="10" rx="5" fill="#EDE7FF" />
        <rect x="212" y="320" width="56" height="8" rx="4" fill="#EDE7FF" />
      </g>

      <circle cx="148" cy="352" r="17" fill="#F7C3A3" />
      <circle cx="332" cy="348" r="17" fill="#F7C3A3" />

      <g transform="translate(348 214)">
        <circle r="31" fill="#FFFFFF" stroke="#EDE7FF" strokeWidth="3" />
        <rect x="-14" y="-2" width="28" height="24" rx="7" fill="#6631E8" />
        <path d="M-8-2v-7a8 8 0 0116 0v7" stroke="#6631E8" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cy="9" r="3.4" fill="#FFFFFF" />
      </g>

      <g transform="translate(110 226) rotate(-18)">
        <circle r="15" fill="#FFCDA4" />
        <circle r="6" fill="#FFFFFF" />
        <rect x="12" y="-4" width="30" height="8" rx="4" fill="#FFCDA4" />
        <rect x="30" y="3" width="9" height="10" rx="2" fill="#FFCDA4" />
      </g>

      <path d="M102 196l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10z" fill="#FFE8D2" />
      <path d="M390 300l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="#FFFFFF" opacity="0.8" />
      <path d="M86 250l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill="#FFAB6B" />
    </svg>
  )
}

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await customerFetch('/forgot-password', { method: 'POST', body: { email: email.trim() } })
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_minmax(0,480px)]">
        <section className="order-2 lg:order-1">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-purple-800 via-purple-600 to-purple-400 p-6 shadow-lift sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-ember-400/20" />
            <ForgotPasswordArt />
          </div>
        </section>

        <section className="order-1 lg:order-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-purple-50 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-purple-700">
            <Mail size={13} /> Account recovery
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
            Forgot your<br className="hidden sm:block" /> password?
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
            No stress — it happens. Enter the email on your account and we’ll send a secure
            link to reset your password.
          </p>

          <div className="mt-8 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-8">
            {sent ? (
              <div className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 size={28} />
                </span>
                <h2 className="mt-5 font-display text-2xl font-bold text-ink">Check your inbox</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  If an account exists for <strong className="text-ink">{email}</strong>, a password
                  reset link is on its way. It expires in 1 hour.
                </p>
                <p className="mt-3 text-xs text-muted">
                  Didn’t get it? Check your spam folder, or try again in a moment.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button onClick={() => setSent(false)} className="btn-ghost py-2.5 text-xs">Try another email</button>
                  <Link to="/login" className="btn-primary py-2.5 text-xs">Back to sign in</Link>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Email address</span>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </label>

                {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</p>}

                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {busy ? 'Sending…' : 'Send reset link'}
                </button>

                <Link to="/login" className="flex items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-purple-700 hover:underline">
                  <ArrowLeft size={13} /> Back to sign in
                </Link>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
