import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { customerFetch } from '../lib/customer-api'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [status, setStatus] = useState(token ? 'loading' : 'error')
  const [message, setMessage] = useState(token ? '' : 'This verification link is missing its token.')

  useEffect(() => {
    if (!token) return
    let cancelled = false
    customerFetch(`/verify-email?token=${encodeURIComponent(token)}`)
      .then(() => {
        if (!cancelled) setStatus('success')
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus('error')
          setMessage(err.message)
        }
      })
    return () => { cancelled = true }
  }, [token])

  return (
    <main className="mx-auto flex max-w-xl flex-col items-center px-5 py-24 text-center sm:px-8">
      {status === 'loading' && (
        <>
          <Loader2 size={42} className="animate-spin text-purple-600" />
          <h1 className="mt-6 font-display text-2xl font-bold text-ink">Verifying your email…</h1>
          <p className="mt-2 text-sm text-muted">One moment while we confirm this address.</p>
        </>
      )}

      {status === 'success' && (
        <>
          <CheckCircle2 size={46} className="text-emerald-500" />
          <h1 className="mt-6 font-display text-2xl font-bold text-ink">Email verified</h1>
          <p className="mt-2 text-sm text-muted">Thanks! Your email address is confirmed and your account is ready.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/account" className="btn-primary">Go to my account</Link>
            <Link to="/shop" className="btn-ghost">Continue shopping</Link>
          </div>
        </>
      )}

      {status === 'error' && (
        <>
          <XCircle size={46} className="text-rose-500" />
          <h1 className="mt-6 font-display text-2xl font-bold text-ink">We couldn’t verify this link</h1>
          <p className="mt-2 max-w-md text-sm text-muted">{message || 'This link may be invalid or expired.'}</p>
          <p className="mt-3 text-sm text-muted">Sign in and request a new verification email from your account.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/login" className="btn-primary">Sign in</Link>
            <Link to="/shop" className="btn-ghost">Back to shop</Link>
          </div>
        </>
      )}
    </main>
  )
}
