import ProductCard from './ProductCard'

export default function ProductGrid({ products, onAdd, linkPrefix }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onAdd={onAdd} linkPrefix={linkPrefix} />
      ))}
    </div>
  )
}
