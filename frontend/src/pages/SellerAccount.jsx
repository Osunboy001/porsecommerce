import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Clock3, LogOut, Package, Store, XCircle } from 'lucide-react'
import { useCurrency } from '../lib/currency-context'
import { clearSellerToken, getSellerToken, sellerFetch } from '../lib/seller-api'

const statusStyles = {
  ACTIVE: 'bg-emerald-50 text-emerald-700',
  PENDING: 'bg-amber-50 text-amber-700',
  SUSPENDED: 'bg-rose-50 text-rose-700',
  REJECTED: 'bg-rose-50 text-rose-700',
}

const statusMessages = {
  ACTIVE: 'Your application is approved. You can now manage your store and list products.',
  PENDING: 'Your application is pending review. An admin will approve it shortly.',
  SUSPENDED: 'Your account is suspended. Contact support if you think this is a mistake.',
  REJECTED: 'Your application was not approved.',
}

export default function SellerAccount() {
  const { formatPrice } = useCurrency()
  const navigate = useNavigate()
  const [seller, setSeller] = useState(null)

  useEffect(() => {
    if (!getSellerToken()) {
      navigate('/seller/login', { replace: true })
      return
    }
    let cancelled = false
    sellerFetch('/me')
      .then((data) => { if (!cancelled) setSeller(data.seller) })
      .catch(() => {
        if (!cancelled) navigate('/seller/login', { replace: true })
      })
    return () => { cancelled = true }
  }, [navigate])

  function logout() {
    clearSellerToken()
    navigate('/seller/login', { replace: true })
  }

  if (!seller) {
    return <main className="mx-auto max-w-3xl px-5 py-24 text-center text-sm text-muted">Loading seller account…</main>
  }

  const Icon = seller.status === 'ACTIVE' ? CheckCircle2 : seller.status === 'PENDING' ? Clock3 : XCircle

  return (
    <main className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-purple-700">Seller portal</span>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">My seller account</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/seller/products" className="btn-primary py-2.5 text-xs">
            <Package size={14} /> Manage products
          </Link>
          {seller.status === 'ACTIVE' && (
            <Link to={`/stores/${seller.slug}`} className="btn-ghost py-2.5 text-xs">
              <Store size={14} /> View my store
            </Link>
          )}
          <button type="button" onClick={logout} className="btn-ghost py-2.5 text-xs">
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </div>

      <section className="mt-8 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift sm:p-8">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-purple-50 text-purple-700"><Store size={24} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold text-ink">{seller.name}</h2>
            <p className="mt-0.5 text-sm text-muted">Owned by {seller.ownerName || '—'}</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${statusStyles[seller.status] ?? 'bg-slate-100 text-slate-700'}`}>
            <Icon size={14} /> {seller.status}
          </span>
        </div>

        <div className="mt-6 flex items-start gap-2 rounded-xl bg-canvas p-4 text-sm text-muted">
          <Icon size={16} className="mt-0.5 shrink-0" />
          <p>{statusMessages[seller.status] ?? 'Your account status is being reviewed.'}</p>
        </div>

        <dl className="mt-7 grid gap-3 sm:grid-cols-2">
          {[
            ['Email', seller.email || '—'],
            ['Phone', seller.phone || '—'],
            ['Products', seller.productCount ?? 0],
            ['Orders', seller.orderCount ?? 0],
            ['Revenue', formatPrice(seller.revenue ?? 0)],
            ['Commission rate', `${seller.commissionRate ?? 0}%`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-black/[0.06] px-4 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
              <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-6 text-xs text-muted">
        Need help? <Link to="/contact" className="font-semibold text-purple-700 hover:underline">Contact support</Link>
      </p>
    </main>
  )
}
