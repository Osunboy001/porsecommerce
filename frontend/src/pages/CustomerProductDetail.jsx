import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Heart, Star } from 'lucide-react'
import { getProducts } from '../lib/api'
import { customerFetch } from '../lib/customer-api'
import { useCurrency } from '../lib/currency-context'

export default function CustomerProductDetail({ onAdd }) {
  const { formatPrice } = useCurrency()
  const { slug } = useParams()
  const [product, setProduct] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    getProducts().then((all) => { if (!cancelled) setProduct(all.find((p) => p.slug === slug) || null) })
    return () => { cancelled = true }
  }, [slug])

  async function toggleWishlist() {
    if (!product?.id) return
    try {
      if (saved) {
        await customerFetch(`/wishlist/${product.id}`, { method: 'DELETE' })
        setSaved(false)
      } else {
        await customerFetch('/wishlist', { method: 'POST', body: { productId: product.id } })
        setSaved(true)
      }
    } catch {}
  }

  if (!product) return <div className="py-20 text-center text-sm text-muted">Loading product…</div>

  return (
    <div>
      <Link to="/account" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={15} /> Back to market</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        <img src={product.image} alt={product.name} className="aspect-square w-full rounded-3xl object-cover bg-purple-50 border border-black/[0.06]" />
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-purple-700">{product.category}</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">{product.name}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm text-muted"><Star size={14} className="fill-ember-500 text-ember-500" /> {product.rating?.toFixed?.(1) ?? '0.0'} ({product.reviewCount ?? 0})</div>
          <p className="mt-4 font-accent text-3xl font-bold text-ink">{formatPrice(product.price)}</p>
          <p className="mt-4 text-sm leading-relaxed text-muted">{product.shortDescription || product.description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => onAdd?.(product, 1)} className="btn-primary">Add to bag</button>
            <button onClick={toggleWishlist} className="btn-ghost"><Heart size={16} className={saved ? 'fill-rose-500 text-rose-500' : ''} /> {saved ? 'Saved to wishlist' : 'Add to wishlist'}</button>
          </div>

          <div className="mt-8">
            <h2 className="font-display text-xl font-bold text-ink">Reviews</h2>
            <div className="mt-4 space-y-3">
              {(product.reviews || []).length === 0 && <p className="text-sm text-muted">No reviews yet.</p>}
              {(product.reviews || []).map((r, i) => (
                <article key={i} className="rounded-2xl border border-black/[0.06] p-4">
                  <div className="flex items-center gap-1">{[1,2,3,4,5].map((n)=><Star key={n} size={13} className={n<=Math.round(r.rating)?'fill-ember-500 text-ember-500':'fill-black/10 text-black/10'} />)}</div>
                  {r.title && <p className="mt-1 text-sm font-semibold text-ink">{r.title}</p>}
                  <p className="mt-1 text-sm text-muted">{r.body}</p>
                  {r.images?.length > 0 && <div className="mt-2 flex gap-2 flex-wrap">{r.images.map((u,j)=><img key={j} src={u} alt="" className="h-14 w-14 rounded-lg object-cover border border-black/10" />)}</div>}
                  <p className="mt-2 text-[11px] text-muted">{r.author} {r.createdAt ? `· ${new Date(r.createdAt).toLocaleDateString()}` : ''}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
