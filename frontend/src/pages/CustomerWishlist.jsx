import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { customerFetch } from '../lib/customer-api'
import { useCurrency } from '../lib/currency-context'

export default function CustomerWishlist() {
  const { formatPrice } = useCurrency()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try { setItems(await customerFetch('/wishlist')) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function remove(productId) {
    await customerFetch(`/wishlist/${productId}`, { method: 'DELETE' })
    setItems((cur) => cur.filter((i) => i.productId !== productId))
  }

  if (loading) return <div className="py-20 text-center text-sm text-muted">Loading wishlist…</div>
  return (
    <section className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-lift">
      <h1 className="font-display text-2xl font-bold text-ink">Wishlist</h1>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.length === 0 && <p className="text-sm text-muted">No wishlist items yet.</p>}
        {items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-black/[0.06] p-3">
            <img src={item.image} alt="" className="aspect-square w-full rounded-xl object-cover bg-purple-50" />
            <p className="mt-3 text-sm font-semibold text-ink">{item.name}</p>
            <p className="text-sm text-muted">{formatPrice(item.price)}</p>
            <div className="mt-3 flex gap-2">
              <Link to={`/account/product/${item.slug}`} className="btn-ghost py-2 text-xs flex-1">View</Link>
              <button onClick={() => remove(item.productId)} className="btn-ghost py-2 text-xs text-rose-600"><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
