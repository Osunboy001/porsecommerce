import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Store } from 'lucide-react'
import ProductGrid from '../components/ProductGrid'
import { getSellerStore } from '../lib/seller-api'

export default function SellerStore({ onAdd }) {
  const { slug } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setData(null)
    setError('')
    getSellerStore(slug)
      .then((result) => { if (!cancelled) setData(result) })
      .catch((err) => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [slug])

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-ink">Store not found</h1>
        <p className="mt-3 text-sm text-muted">{error}</p>
        <Link to="/shop" className="btn-primary mt-8">Back to shop</Link>
      </main>
    )
  }

  if (!data) {
    return <main className="mx-auto max-w-7xl px-5 py-24 text-center text-sm text-muted">Loading store…</main>
  }

  const { seller, products } = data

  return (
    <main className="mx-auto max-w-7xl px-5 pb-24 pt-6 sm:px-8 sm:pt-10">
      <nav className="flex items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
        <Link to="/shop" className="transition hover:text-ink">Shop</Link>
        <ChevronRight size={13} />
        <span className="font-medium text-ink">{seller.name}</span>
      </nav>

      <section className="mt-6 overflow-hidden rounded-4xl bg-ink px-6 py-10 text-white shadow-lift sm:px-10">
        <div className="flex flex-wrap items-center gap-5">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-purple-600"><Store size={28} /></span>
          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-purple-300">Seller store</span>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{seller.name}</h1>
            <p className="mt-2 text-sm text-white/60">Owned by {seller.ownerName || 'the seller'} · ★ {seller.rating.toFixed(1)} rating</p>
          </div>
          <Link to="/shop" className="btn-ghost border-white/20 bg-white/10 py-2.5 text-xs text-white hover:bg-white/20">
            <ArrowLeft size={14} /> All products
          </Link>
        </div>
      </section>

      <div className="mt-10 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-ink">Products from {seller.name}</h2>
          <p className="mt-1 text-sm text-muted">{products.length} approved listing{products.length === 1 ? '' : 's'}</p>
        </div>
      </div>

      <div className="mt-7">
        {products.length ? (
          <ProductGrid products={products} onAdd={onAdd} />
        ) : (
          <div className="rounded-3xl border border-black/[0.06] bg-white p-12 text-center">
            <p className="text-sm text-muted">This seller hasn’t published any products yet.</p>
            <Link to="/shop" className="btn-primary mt-6">Browse the shop</Link>
          </div>
        )}
      </div>
    </main>
  )
}
