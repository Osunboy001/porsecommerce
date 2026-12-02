import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Heart, LogOut, Package, ShoppingBag, Star, Truck, UserRound } from 'lucide-react'
import { formatPrice } from '../lib/api'
import { clearCustomerToken, customerFetch, getCustomerToken } from '../lib/customer-api'

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-purple-50 text-purple-700"><Icon size={17} /></span>
      </div>
      <p className="mt-3 font-display text-2xl font-bold text-ink">{value}</p>
    </div>
  )
}

function StatusBadge({ status }) {
  const tones = {
    DELIVERED: 'bg-emerald-50 text-emerald-700',
    SHIPPED: 'bg-blue-50 text-blue-700',
    PROCESSING: 'bg-amber-50 text-amber-700',
    CONFIRMED: 'bg-purple-50 text-purple-700',
    PENDING: 'bg-slate-100 text-slate-700',
    CANCELLED: 'bg-rose-50 text-rose-700',
    RETURNED: 'bg-rose-50 text-rose-700',
  }
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tones[status] ?? 'bg-slate-100 text-slate-700'}`}>{status}</span>
}

export default function CustomerAccount() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!getCustomerToken()) {
      navigate('/login', { replace: true })
      return
    }
    let cancelled = false
    customerFetch('/overview')
      .then((res) => { if (!cancelled) setData(res) })
      .catch((err) => {
        if (!cancelled) {
          clearCustomerToken()
          setError(err.message)
          navigate('/login', { replace: true })
        }
      })
    return () => { cancelled = true }
  }, [navigate])

  function logout() {
    clearCustomerToken()
    navigate('/login', { replace: true })
  }

  if (!data) {
    return <main className="mx-auto max-w-6xl px-5 py-24 text-center text-sm text-muted">Loading account…</main>
  }

  const { customer, stats, recentOrders, recentNotifications } = data

  return (
    <main className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-purple-700">My account</span>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">Welcome back, {customer.firstName || customer.name}!</h1>
          <p className="mt-1 text-sm text-muted">Here’s a quick summary of your shopping activity.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/account/reviews" className="btn-ghost py-2.5 text-xs"><Star size={14} /> My Reviews</Link>
          <button onClick={logout} className="btn-ghost py-2.5 text-xs"><LogOut size={14} /> Sign out</button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Package} label="Total Orders" value={stats.totalOrders} />
        <Stat icon={ShoppingBag} label="Pending Orders" value={stats.pendingOrders} />
        <Stat icon={Truck} label="Delivered Orders" value={stats.deliveredOrders} />
        <Stat icon={Heart} label="Wishlist" value={stats.wishlistCount} />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-ink">Recent Orders</h2>
            <span className="text-xs text-muted">Latest purchases</span>
          </div>
          <div className="mt-5 space-y-3">
            {recentOrders.length === 0 && <p className="text-sm text-muted">No orders yet.</p>}
            {recentOrders.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{order.orderNumber || `Order ${order.id.slice(-6)}`}</p>
                  <p className="text-xs text-muted">{order.itemCount} item(s) · {new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-ink">{formatPrice(order.total)}</span>
                  <StatusBadge status={order.status} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-purple-700" />
            <h2 className="font-display text-xl font-bold text-ink">Recent Notifications</h2>
          </div>
          <div className="mt-5 space-y-3">
            {recentNotifications.length === 0 && <p className="text-sm text-muted">No notifications yet.</p>}
            {recentNotifications.map((n) => (
              <div key={n.id} className={`rounded-2xl border px-4 py-3 ${n.read ? 'border-black/[0.06] bg-white' : 'border-purple-100 bg-purple-50/40'}`}>
                <p className="text-sm font-semibold text-ink">{n.title || 'Notification'}</p>
                <p className="mt-0.5 text-xs text-muted">{n.message}</p>
                <p className="mt-1 text-[11px] text-muted">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
        <div className="flex items-center gap-2">
          <UserRound size={18} className="text-purple-700" />
          <h2 className="font-display text-xl font-bold text-ink">Account Details</h2>
        </div>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Name', customer.name || `${customer.firstName} ${customer.lastName}`.trim()],
            ['Email', customer.email],
            ['Phone', customer.phone || '—'],
            ['Address', customer.address || '—'],
            ['City', customer.city || '—'],
            ['State', customer.state || '—'],
            ['Country', customer.country || '—'],
            ['Status', customer.status],
            ['Joined', customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-black/[0.06] px-4 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
              <dd className="mt-1 text-sm font-semibold text-ink break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}
      </section>
    </main>
  )
}
