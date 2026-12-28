import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import ImageDropzone from '../components/ImageDropzone'
import { discountPercent, getCategories } from '../lib/api'
import { useCurrency } from '../lib/currency-context'
import { getSellerToken, sellerFetch } from '../lib/seller-api'
import { Badge, Button, Card, DataTable, Field, Modal, Toast, inputClass, statusTone } from '../admin/components/ui'

const emptyForm = {
  name: '', sku: '', shortDescription: '', description: '', price: '', compareAtPrice: '', stock: '10',
  categoryId: '', images: [], badge: '', featured: false,
}

export default function SellerProducts() {
  const { formatPrice } = useCurrency()
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!getSellerToken()) navigate('/seller/login', { replace: true })
  }, [navigate])

  const load = useCallback(async () => {
    setError('')
    try {
      const [productRows, categoryRows] = await Promise.all([
        sellerFetch('/products'),
        getCategories(),
      ])
      setProducts(productRows)
      setCategories(categoryRows)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  function openCreate() {
    setEditingId(null)
    setForm({ ...emptyForm, images: [] })
  }

  function openEdit(product) {
    setEditingId(product.id)
    setForm({
      name: product.name,
      sku: product.sku,
      shortDescription: product.shortDescription,
      description: product.description,
      price: String(product.price),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : '',
      stock: String(product.stock),
      categoryId: product.categoryId ?? '',
      images: product.images ?? [],
      badge: product.badge ?? '',
      featured: product.featured,
    })
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = {
        ...form,
        categoryId: form.categoryId || undefined,
        compareAtPrice: form.compareAtPrice === '' ? null : form.compareAtPrice,
      }
      if (editingId) await sellerFetch(`/products/${editingId}`, { method: 'PATCH', body: payload })
      else await sellerFetch('/products', { method: 'POST', body: payload })
      setForm(null)
      setToast(editingId ? 'Product updated and sent for review' : 'Product submitted for approval')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(product) {
    if (!window.confirm(`Archive "${product.name}"? It will be hidden from the shop.`)) return
    try {
      await sellerFetch(`/products/${product.id}`, { method: 'DELETE' })
      setToast('Product archived')
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const columns = [
    {
      key: 'product', label: 'Product', render: (product) => (
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-purple-50">
            {product.images[0] ? <img src={product.images[0]} alt="" className="h-full w-full object-cover" /> : <span className="text-[10px] font-bold text-muted">IMG</span>}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{product.name}</p>
            <p className="mt-0.5 text-[11px] text-muted">SKU {product.sku || '—'}</p>
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (product) => product.category.name || 'Uncategorised' },
    { key: 'price', label: 'Price', render: (product) => (
      <div className="flex flex-col">
        <span className="font-semibold text-ink">{formatPrice(product.price)}</span>
        {product.compareAtPrice && <span className="text-[11px] text-muted line-through">{formatPrice(product.compareAtPrice)}</span>}
        {discountPercent(product) > 0 && <span className="text-[11px] font-bold text-rose-600">-{discountPercent(product)}%</span>}
      </div>
    ) },
    { key: 'stock', label: 'Stock', render: (product) => <span className="text-ink">{product.stock}</span> },
    { key: 'status', label: 'Status', render: (product) => <Badge tone={statusTone(product.status)}>{product.status}</Badge> },
    {
      key: 'actions', label: 'Actions', className: 'text-right', render: (product) => (
        <div className="flex justify-end gap-1.5">
          <button onClick={() => openEdit(product)} title="Edit" className="rounded-lg bg-slate-100 p-2 text-muted hover:bg-purple-50 hover:text-purple-700"><Pencil size={15} /></button>
          <button onClick={() => remove(product)} title="Archive" className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-purple-700">Seller portal</span>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink">My products</h1>
          <p className="mt-1 text-sm text-muted">{products.length} listings · submitted products go live after admin approval</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/seller" className="btn-ghost py-2.5 text-xs"><ArrowLeft size={14} /> Account</Link>
          <Button icon={Plus} onClick={openCreate}>Add product</Button>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
        <span className="font-bold">Note:</span>
        <p>Editing an approved product returns it to PENDING until an admin reviews the change. Only ACTIVE products appear in the buyer shop.</p>
      </div>

      {error && <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <Card className="mt-5"><DataTable columns={columns} rows={products} empty="No products yet — add your first listing" /></Card>

      {form && (
        <Modal
          title={editingId ? 'Edit product' : 'Add product'}
          subtitle="Submitted products stay pending until approved"
          wide
          onClose={() => setForm(null)}
        >
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product name"><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} /></Field>
              <Field label="SKU"><input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} className={inputClass} /></Field>
              <Field label="New price (USD)" hint="The price buyers pay"><input required type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className={inputClass} /></Field>
              <Field label="Old price (USD)" hint="Optional — crossed out on the storefront"><input type="number" min="0.01" step="0.01" value={form.compareAtPrice} onChange={(event) => setForm({ ...form, compareAtPrice: event.target.value })} placeholder="e.g. 79.99" className={inputClass} /></Field>
              <Field label="Stock"><input required type="number" min="0" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} className={inputClass} /></Field>
              <Field label="Category">
                <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} className={inputClass}>
                  <option value="">No category</option>
                  {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
              <Field label="Badge"><input value={form.badge} onChange={(event) => setForm({ ...form, badge: event.target.value })} placeholder="New, Limited…" className={inputClass} /></Field>
              <div className="sm:col-span-2">
                <ImageDropzone
                  value={form.images}
                  onChange={(urls) => setForm((current) => ({ ...current, images: urls }))}
                  uploadUrl="/api/sellers/uploads"
                  token={getSellerToken()}
                  hint="The first image is the main listing photo. Uploaded images are reviewed with the product."
                />
              </div>
              <Field label="Short description" className="sm:col-span-2"><input value={form.shortDescription} onChange={(event) => setForm({ ...form, shortDescription: event.target.value })} className={inputClass} /></Field>
              <Field label="Description" className="sm:col-span-2"><textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={inputClass} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} className="h-4 w-4 accent-purple-600" />
              Feature this product
            </label>
            <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
              <Button type="button" variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Submit product'}</Button>
            </div>
          </form>
        </Modal>
      )}
      <Toast message={toast} onClose={() => setToast('')} />
    </main>
  )
}
