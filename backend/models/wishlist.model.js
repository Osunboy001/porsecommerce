import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value ?? null
}

export async function listWishlist(customerId) {
  if (!ObjectId.isValid(customerId)) return []
  const db = await getDb()
  const rows = await db.collection('wishlists').aggregate([
    { $match: { customerId: new ObjectId(customerId) } },
    { $sort: { createdAt: -1 } },
    { $lookup: { from: 'products', localField: 'productId', foreignField: '_id', as: 'product' } },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
  ]).toArray()

  return rows.filter((r) => r.product).map((r) => ({
    id: r._id.toHexString(),
    productId: r.product._id.toHexString(),
    slug: r.product.slug,
    name: r.product.name,
    price: (r.product.priceCents ?? 0) / 100,
    image: r.product.images?.[0]?.url ?? '',
    createdAt: toIso(r.createdAt),
  }))
}

export async function addToWishlist(customerId, productId) {
  if (!ObjectId.isValid(customerId) || !ObjectId.isValid(productId)) return null
  const db = await getDb()
  const product = await db.collection('products').findOne({ _id: new ObjectId(productId), status: 'ACTIVE' })
  if (!product) return null
  const filter = { customerId: new ObjectId(customerId), productId: new ObjectId(productId) }
  const existing = await db.collection('wishlists').findOne(filter)
  if (existing) return { id: existing._id.toHexString(), alreadyExists: true }
  const doc = { ...filter, createdAt: new Date() }
  const result = await db.collection('wishlists').insertOne(doc)
  return { id: result.insertedId.toHexString(), alreadyExists: false }
}

export async function removeFromWishlist(customerId, productId) {
  if (!ObjectId.isValid(customerId) || !ObjectId.isValid(productId)) return false
  const db = await getDb()
  const result = await db.collection('wishlists').deleteOne({
    customerId: new ObjectId(customerId),
    productId: new ObjectId(productId),
  })
  return result.deletedCount > 0
}
