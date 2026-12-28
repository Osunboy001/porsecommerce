import { useEffect, useState } from 'react'
import { customerFetch } from '../lib/customer-api'
import { useCurrency } from '../lib/currency-context'

function StatusBadge({ status }) {
  const tones = { DELIVERED: 'bg-emerald-50 text-emerald-700', SHIPPED: 'bg-blue-50 text-blue-700', PROCESSING: 'bg-amber-50 text-amber-700', CONFIRMED: 'bg-purple-50 text-purple-700', PENDING: 'bg-slate-100 text-slate-700', CANCELLED: 'bg-rose-50 text-rose-700', RETURNED: 'bg-rose-50 text-rose-700' }
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tones[status] ?? 'bg-slate-100 text-slate-700'}`}>{status}</span>
}

export default function CustomerOrders() {
  const { formatPrice } = useCurrency()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => { customerFetch('/orders').then(setOrders).finally(() => setLoading(false)) }, [])
  if (loading) return <div className="py-20 text-center text-sm text-muted">Loading orders…</div>
  return (
    <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
      <h1 className="font-display text-2xl font-bold text-ink">My Orders</h1>
      <div className="mt-5 space-y-3">
        {orders.length === 0 && <p className="text-sm text-muted">No orders yet.</p>}
        {orders.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">{o.orderNumber || `Order ${o.id.slice(-6)}`}</p>
              <p className="text-xs text-muted">{o.itemCount} item(s) · {new Date(o.createdAt).toLocaleDateString()}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-ink">{formatPrice(o.total)}</span>
              <StatusBadge status={o.status} />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
