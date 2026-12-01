import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value ?? null
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function serializeReview(review, product = null) {
  if (!review) return null
  return {
    id: review._id.toHexString(),
    productId: review.productId?.toHexString?.() ?? String(review.productId ?? ''),
    customerId: review.customerId?.toHexString?.() ?? String(review.customerId ?? ''),
    author: review.author ?? 'Customer',
    rating: review.rating ?? 0,
    title: review.title ?? '',
    body: review.body ?? '',
    images: Array.isArray(review.images) ? review.images : [],
    status: review.status ?? 'APPROVED',
    createdAt: toIso(review.createdAt),
    updatedAt: toIso(review.updatedAt),
    product: product ? {
      id: product._id.toHexString(),
      name: product.name,
      slug: product.slug,
      image: product.images?.[0]?.url ?? '',
    } : undefined,
  }
}

async function reviewsCol() {
  const db = await getDb()
  return db.collection('reviews')
}

export async function hasPurchasedProduct(customerId, productId) {
  if (!ObjectId.isValid(customerId) || !ObjectId.isValid(productId)) return false
  const db = await getDb()
  const order = await db.collection('orders').findOne({
    customerId: new ObjectId(customerId),
    'items.productId': new ObjectId(productId),
    status: { $nin: ['CANCELLED'] },
  }, { projection: { _id: 1 } })
  return Boolean(order)
}

export async function listPurchasedProductsForReview(customerId) {
  if (!ObjectId.isValid(customerId)) return []
  const db = await getDb()
  const cid = new ObjectId(customerId)
  const orders = await db.collection('orders').find(
    { customerId: cid, status: { $nin: ['CANCELLED'] } },
    { projection: { items: 1, createdAt: 1 } },
  ).toArray()

  const productIds = [...new Set(orders.flatMap((o) => (o.items ?? []).map((i) => i.productId?.toHexString?.()).filter(Boolean)))]
  if (!productIds.length) return []
  const objIds = productIds.filter(ObjectId.isValid).map((id) => new ObjectId(id))
  const [products, existingReviews] = await Promise.all([
    db.collection('products').find({ _id: { $in: objIds } }, { projection: { name: 1, slug: 1, images: 1 } }).toArray(),
    db.collection('reviews').find({ customerId: cid, productId: { $in: objIds } }).toArray(),
  ])
  const reviewByProduct = new Map(existingReviews.map((r) => [r.productId.toHexString(), r]))
  return products.map((p) => {
    const review = reviewByProduct.get(p._id.toHexString())
    return {
      productId: p._id.toHexString(),
      name: p.name,
      slug: p.slug,
      image: p.images?.[0]?.url ?? '',
      review: review ? serializeReview(review) : null,
    }
  })
}

export async function listCustomerReviews(customerId) {
  if (!ObjectId.isValid(customerId)) return []
  const db = await getDb()
  const cid = new ObjectId(customerId)
  const rows = await db.collection('reviews').aggregate([
    { $match: { customerId: cid } },
    { $sort: { createdAt: -1 } },
    { $lookup: { from: 'products', localField: 'productId', foreignField: '_id', as: 'product' } },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
  ]).toArray()
  return rows.map((r) => serializeReview(r, r.product))
}

export async function createReview({ customerId, customerName, productId, rating, title, body, images }) {
  if (!ObjectId.isValid(customerId) || !ObjectId.isValid(productId)) return null
  const col = await reviewsCol()
  const now = new Date()
  const doc = {
    customerId: new ObjectId(customerId),
    productId: new ObjectId(productId),
    author: customerName || 'Customer',
    rating,
    title: title ?? '',
    body: body ?? '',
    images: Array.isArray(images) ? images.filter((u) => typeof u === 'string').slice(0, 5) : [],
    status: 'APPROVED',
    createdAt: now,
    updatedAt: now,
  }
  const result = await col.insertOne(doc)
  return serializeReview({ ...doc, _id: result.insertedId })
}

export async function findReviewById(id) {
  if (!ObjectId.isValid(id)) return null
  const col = await reviewsCol()
  return col.findOne({ _id: new ObjectId(id) })
}

export async function updateReview(id, customerId, updates) {
  if (!ObjectId.isValid(id) || !ObjectId.isValid(customerId)) return null
  const col = await reviewsCol()
  const review = await col.findOne({ _id: new ObjectId(id), customerId: new ObjectId(customerId) })
  if (!review) return null
  const set = { updatedAt: new Date() }
  if (updates.rating !== undefined) set.rating = updates.rating
  if (updates.title !== undefined) set.title = updates.title
  if (updates.body !== undefined) set.body = updates.body
  if (updates.images !== undefined) set.images = Array.isArray(updates.images) ? updates.images.filter((u) => typeof u === 'string').slice(0, 5) : []
  await col.updateOne({ _id: review._id }, { $set: set })
  return serializeReview({ ...review, ...set })
}
