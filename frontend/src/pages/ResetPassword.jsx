import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react'
import { customerFetch } from '../lib/customer-api'

const inputClass = 'w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-100'

function ResetArt() {
  return (
    <svg viewBox="0 0 480 300" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-auto w-full" role="img" aria-label="A secure padlock illustration">
      <defs>
        <linearGradient id="rp-blob" x1="120" y1="30" x2="380" y2="290" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9E74FF" stopOpacity="0.4" />
          <stop offset="1" stopColor="#5122BE" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rp-lock" x1="190" y1="120" x2="300" y2="270" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7C4DFF" />
          <stop offset="1" stopColor="#5122BE" />
        </linearGradient>
      </defs>
      <circle cx="240" cy="150" r="140" fill="url(#rp-blob)" />
      <circle cx="240" cy="150" r="100" fill="#ffffff" opacity="0.08" />
      <ellipse cx="240" cy="270" rx="104" ry="14" fill="#2C1268" opacity="0.3" />

      <path d="M186 140v-26c0-30 24-54 54-54s54 24 54 54v26" stroke="#FFAB6B" strokeWidth="18" strokeLinecap="round" />
      <rect x="164" y="136" width="152" height="120" rx="26" fill="url(#rp-lock)" />
      <rect x="164" y="136" width="152" height="120" rx="26" stroke="#BFA6FF" strokeWidth="3" />
      <circle cx="240" cy="188" r="15" fill="#FFFFFF" />
      <rect x="234" y="196" width="12" height="30" rx="6" fill="#FFFFFF" />

      <circle cx="360" cy="96" r="20" fill="#FFAB6B" opacity="0.9" />
      <circle cx="112" cy="216" r="12" fill="#FFCDA4" opacity="0.8" />
      <path d="M96 110l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10z" fill="#FFE8D2" />
      <path d="M384 220l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="#FFFFFF" opacity="0.85" />
      <circle cx="150" cy="72" r="6" fill="#FFFFFF" opacity="0.5" />
    </svg>
  )
}

const empty = { password: '', confirm: '' }

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [form, setForm] = useState(empty)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  function update(field) {
    return (e) => setForm((c) => ({ ...c, [field]: e.target.value }))
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) {
      setError('The two passwords do not match')
      return
    }
    setBusy(true)
    try {
      await customerFetch('/reset-password', { method: 'POST', body: { token, password: form.password } })
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-xl">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-purple-800 via-purple-600 to-purple-400 px-6 pt-4 shadow-lift">
          <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
          <div className="mx-auto max-w-sm"><ResetArt /></div>
        </div>

        <div className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-8">
          {!token ? (
            <div className="text-center">
              <h1 className="font-display text-2xl font-bold text-ink">This link is incomplete</h1>
              <p className="mt-2 text-sm text-muted">
                The password reset link is missing its token. Request a new link from the forgot password page.
              </p>
              <Link to="/forgot-password" className="btn-primary mt-6">Request a new link</Link>
            </div>
          ) : done ? (
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={28} />
              </span>
              <h1 className="mt-5 font-display text-2xl font-bold text-ink">Password updated</h1>
              <p className="mt-2 text-sm text-muted">
                Your password has been reset successfully. You can now sign in with your new password.
              </p>
              <Link to="/login" className="btn-primary mt-6">Sign in</Link>
            </div>
          ) : (
            <>
              <span className="inline-flex items-center gap-2 rounded-full bg-purple-50 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-purple-700">
                <KeyRound size={13} /> New password
              </span>
              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink">Choose a new password</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Make it strong: at least 8 characters with uppercase, lowercase, a number and a special character.
              </p>

              <form onSubmit={submit} className="mt-6 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">New password</span>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input
                      type={show ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={update('password')}
                      placeholder="••••••••"
                      className={`${inputClass} pl-10 pr-11`}
                    />
                    <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-3 text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
                      {show ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-muted">Confirm new password</span>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3.5 top-3.5 text-muted" />
                    <input
                      type={show ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={form.confirm}
                      onChange={update('confirm')}
                      placeholder="••••••••"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </label>

                {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">{error}</p>}

                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {busy ? 'Saving…' : 'Reset password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
