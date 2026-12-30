import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ChevronRight, Loader2, Package, XCircle } from 'lucide-react'
import { formatCurrency } from '../lib/currency'
import { verifyPayment } from '../lib/payment-api'

export default function PaymentCallback({ onPaid }) {
  const [searchParams] = useSearchParams()
  const txRef = searchParams.get('tx_ref') ?? ''
  const [state, setState] = useState({ status: 'loading', error: '', order: null })
  useEffect(() => {
    if (!txRef) {
      setState({ status: 'error', error: 'No payment reference was returned. Return to checkout to try again.', order: null })
      return undefined
    }

    // Don't guard with a ref: React StrictMode runs effects twice in dev, and a
    // ref guard would cancel the first request then skip the second, leaving
    // this page stuck on "Confirming your payment…". The API verify is idempotent.
    let cancelled = false
    verifyPayment(txRef)
      .then((data) => {
        if (cancelled) return
        if (data.status === 'PAID') onPaid?.(data.order)
        setState({ status: data.status === 'PAID' ? 'paid' : 'failed', error: '', order: data.order ?? null })
      })
      .catch((err) => {
        if (!cancelled) setState({ status: 'error', error: err?.message ?? 'Could not confirm your payment.', order: null })
      })

    return () => {
      cancelled = true
    }
  }, [txRef, onPaid])

  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-6 sm:px-8 sm:pt-10">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
        <Link to="/" className="transition hover:text-ink">Home</Link>
        <ChevronRight size={13} />
        <span className="font-medium text-ink">Payment status</span>
      </nav>

      {state.status === 'loading' ? (
        <div className="mt-10 rounded-4xl border border-black/[0.06] bg-white p-12 text-center shadow-soft">
          <Loader2 size={36} className="mx-auto animate-spin text-purple-600" />
          <h1 className="mt-6 font-display text-2xl font-bold text-ink">Confirming your payment…</h1>
          <p className="mt-2 text-sm text-muted">We’re checking your transaction with Flutterwave. Please don’t close this page.</p>
        </div>
      ) : state.status === 'paid' ? (
        <div className="mt-10 rounded-4xl border border-black/[0.06] bg-white p-8 text-center shadow-soft sm:p-12">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={32} />
          </span>
          <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">Payment confirmed</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Thank you for your order!</h1>
          <p className="mt-3 text-sm text-muted">
            Your payment has been verified and your order is confirmed. A confirmation will be sent to{' '}
            <span className="font-medium text-ink">{state.order?.customer?.email ?? 'your email'}</span>.
          </p>

          {state.order && (
            <dl className="mx-auto mt-8 max-w-md space-y-3 rounded-2xl bg-canvas px-5 py-4 text-left text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Order number</dt>
                <dd className="font-accent font-bold text-ink">{state.order.orderNumber}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Amount paid</dt>
                <dd className="font-accent font-bold text-ink">
                  {formatCurrency(state.order.chargedAmount, state.order.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Delivery to</dt>
                <dd className="text-right font-medium text-ink">
                  {[state.order.delivery?.city, state.order.delivery?.country].filter(Boolean).join(', ') || '—'}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/shop" className="btn-primary">
              Continue shopping <ArrowRight size={16} />
            </Link>
            <Link to="/account/orders" className="inline-flex items-center gap-2 rounded-full border border-black/[0.1] px-5 py-3 text-sm font-semibold text-ink transition hover:bg-purple-50">
              <Package size={15} /> View my orders
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 rounded-4xl border border-black/[0.06] bg-white p-8 text-center shadow-soft sm:p-12">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-50 text-rose-600">
            <XCircle size={32} />
          </span>
          <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.18em] text-rose-700">Payment not completed</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
            {state.status === 'failed' ? 'We couldn’t confirm this payment' : 'Couldn’t check payment status'}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted">
            {state.error || 'The payment may have been cancelled or declined. Your bag is still saved, so you can try again.'}
          </p>
          {state.order?.orderNumber && (
            <p className="mt-3 text-xs text-muted">Order reference: <span className="font-semibold text-ink">{state.order.orderNumber}</span></p>
          )}
          <Link to="/checkout" className="btn-primary mt-8">
            Back to checkout <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </main>
  )
}
