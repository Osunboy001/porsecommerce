import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import { getCategories, getProducts } from '../lib/api'

const categoryGradients = [
  'from-purple-600 via-fuchsia-500 to-rose-500',
  'from-sky-600 via-blue-500 to-indigo-500',
  'from-emerald-600 via-teal-500 to-cyan-500',
  'from-amber-600 via-orange-500 to-rose-500',
  'from-slate-700 via-slate-600 to-zinc-600',
]

export default function CustomerCategories() {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    Promise.all([getCategories(), getProducts()])
      .then(([c, p]) => {
        if (!cancelled) {
          setCategories(c || [])
          setProducts(p || [])
        }
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const needle = filter.trim().toLowerCase()
  const visible = categories.filter((category) =>
    !needle ||
    category.name.toLowerCase().includes(needle) ||
    (category.subcategories || []).some((item) => item.toLowerCase().includes(needle)),
  )

  if (loading) return <div className="py-20 text-center text-sm text-muted">Loading categories…</div>

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ember-600">Browse</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Categories</h1>
          <p className="mt-2 text-sm text-muted">Pick a category to shop inside your account.</p>
        </div>
        <label className="relative w-full sm:w-72">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            aria-label="Search categories"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Search categories"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white pl-10 pr-4 text-sm text-ink placeholder:text-muted/70 focus:border-purple-300 focus:outline-none focus:ring-4 focus:ring-purple-100"
          />
        </label>
      </div>

      {visible.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((category, idx) => {
            const count = products.filter((product) => product.categorySlug === category.slug).length
            const bg = categoryGradients[idx % categoryGradients.length]
            return (
              <Link
                key={category.id || category.slug}
                to={`/account?category=${encodeURIComponent(category.slug)}`}
                className="group overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:border-purple-200 hover:shadow-lift"
              >
                <div className="relative aspect-[4/3] w-full bg-slate-100">
                  {category.imageUrl ? (
                    <img src={category.imageUrl} alt={category.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  ) : (
                    <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${bg}`}>
                      <span className="font-display text-4xl font-extrabold text-white/90">{(category.name || '?').slice(0, 1).toUpperCase()}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h2 className="font-display text-base font-bold text-white">{category.name}</h2>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-white/90">
                      {count ? `${count} ${count === 1 ? 'product' : 'products'}` : 'Browse'}
                    </p>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="mt-8 rounded-4xl border border-dashed border-purple-200 bg-white px-6 py-16 text-center">
          <h2 className="font-display text-xl font-bold text-ink">No categories found</h2>
          <p className="mt-2 text-sm text-muted">Try a different search term.</p>
        </div>
      )}
    </div>
  )
}
