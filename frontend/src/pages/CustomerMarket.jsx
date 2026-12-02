import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, Search, Sparkles } from 'lucide-react'
import ProductCard from '../components/ProductCard'
import { getCategories, getProducts } from '../lib/api'

const categoryGradients = [
  'from-purple-600 via-fuchsia-500 to-rose-500',
  'from-sky-600 via-blue-500 to-indigo-500',
  'from-emerald-600 via-teal-500 to-cyan-500',
  'from-amber-600 via-orange-500 to-rose-500',
  'from-slate-700 via-slate-600 to-zinc-600',
]

function CategoryTile({ category, index, onPick, active }) {
  const bg = categoryGradients[index % categoryGradients.length]
  return (
    <button
      type="button"
      onClick={() => onPick(category.slug)}
      className={`group relative overflow-hidden rounded-3xl text-left shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift focus:outline-none focus:ring-4 focus:ring-purple-100 ${active ? 'ring-2 ring-purple-600' : ''}`}
      aria-label={`Browse ${category.name}`}
    >
      <div className="relative aspect-[4/3] w-full bg-slate-100">
        {category.imageUrl ? (
          <img src={category.imageUrl} alt={category.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        ) : (
          <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${bg}`}>
            <span className="font-display text-4xl font-extrabold text-white/90">{(category.name || '?').slice(0, 1).toUpperCase()}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="font-display text-lg font-bold leading-tight text-white">{category.name}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-white/90">
            Shop now <ArrowRight size={14} />
          </p>
        </div>
      </div>
    </button>
  )
}

export default function CustomerMarket({ onAdd }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [query, setQuery] = useState('')
  const activeCategory = searchParams.get('category') || ''
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    Promise.all([getCategories(), getProducts()])
      .then(([c, p]) => { if (!cancelled) { setCategories(c); setProducts(p) } })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    return products.filter((p) => {
      const cat = !activeCategory || p.categorySlug === activeCategory
      const text = !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
      return cat && text
    })
  }, [products, q, activeCategory])

  const activeCat = categories.find((c) => c.slug === activeCategory) || null

  if (loading) return <div className="py-20 text-center text-sm text-muted">Loading market…</div>

  function setCategory(slug) {
    const next = new URLSearchParams(searchParams)
    if (slug) next.set('category', slug)
    else next.delete('category')
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-purple-700 via-purple-600 to-indigo-600 px-6 py-10 text-white shadow-lift sm:px-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-72 w-72 rounded-full bg-ember-500/20 blur-3xl" />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-purple-100 ring-1 ring-white/20">
            <Sparkles size={14} /> Customer Market
          </p>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Find what you love.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-purple-100 sm:text-base">
            Tap a category below to see products from that category, or search everything.
          </p>
          <label className="relative mt-6 block max-w-2xl">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-purple-200" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, categories, or keywords…"
              className="h-12 w-full rounded-2xl bg-white/10 pl-11 pr-4 text-sm text-white placeholder:text-purple-200 outline-none ring-1 ring-white/20 focus:ring-2 focus:ring-white/40"
            />
          </label>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ember-600">Categories</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">Shop by category</h2>
            <p className="mt-1 text-sm text-muted">Pick a category to filter the market.</p>
          </div>
          {activeCategory && (
            <button onClick={() => setCategory('')} className="rounded-full border border-black/[0.08] bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-purple-50">
              Clear category
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((c, idx) => (
            <CategoryTile key={c.id || c.slug} category={c} index={idx} active={activeCategory === c.slug} onPick={setCategory} />
          ))}
        </div>
      </section>

      <section className="rounded-4xl border border-black/[0.06] bg-white p-4 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-black/[0.06] pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
              {activeCat ? 'Selected category' : 'All products'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-ink">
              {activeCat ? activeCat.name : 'Everything in the market'}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {filtered.length} item{filtered.length === 1 ? '' : 's'} {q ? `for “${query.trim()}”` : ''}
            </p>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-2 py-16 text-center">
            <h3 className="font-display text-xl font-bold text-ink">No products found</h3>
            <p className="mt-2 text-sm text-muted">Try another search or choose a different category.</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} onAdd={onAdd || (() => {})} linkPrefix="/account/product" />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
