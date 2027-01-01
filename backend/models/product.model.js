import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

const productLookup = {
  $lookup: {
    from: 'categories',
    localField: 'categoryId',
    foreignField: '_id',
    as: 'categoryDoc',
  },
}

const categoryUnwind = {
  $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true },
}

const sellerLookup = {
  $lookup: {
    from: 'sellers',
    localField: 'sellerId',
    foreignField: '_id',
    as: 'sellerDoc',
  },
}

const sellerUnwind = {
  $unwind: { path: '$sellerDoc', preserveNullAndEmptyArrays: true },
}

function toIsoDate(value) {
  if (!value) return null
  return value instanceof Date ? value.toISOString() : value
}

function serializeProduct(product, externalReviews = []) {
  const embedded = (product.reviews ?? [])
    .filter((review) => review.status === 'APPROVED' || !review.status)
    .map(({ author, rating, title, body, createdAt, images }) => ({
      author,
      rating,
      title,
      body,
      images: Array.isArray(images) ? images : [],
      createdAt: toIsoDate(createdAt),
    }))
  const reviews = [...externalReviews, ...embedded]
  const seen = new Set()
  const deduped = reviews.filter((r) => {
    const key = `${r.author}|${r.title}|${r.body}|${r.createdAt}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  const rating = deduped.length
    ? Math.round((deduped.reduce((sum, review) => sum + (review.rating || 0), 0) / deduped.length) * 10) / 10
    : 0

  return {
    id: product._id.toHexString(),
    slug: product.slug,
    sku: product.sku,
    name: product.name,
    shortDescription: product.shortDescription,
    description: product.description,
    price: product.priceCents / 100,
    compareAtPrice: product.compareAtPriceCents ? product.compareAtPriceCents / 100 : null,
    currency: product.currency ?? 'USD',
    stock: product.stock ?? 0,
    featured: Boolean(product.featured),
    category: product.categoryDoc
      ? { name: product.categoryDoc.name, slug: product.categoryDoc.slug }
      : { name: '', slug: '' },
    seller: product.sellerDoc
      ? { id: product.sellerDoc._id.toHexString(), name: product.sellerDoc.name, slug: product.sellerDoc.slug }
      : null,
    brand: product.brand ?? null,
    images: [...(product.images ?? [])]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((image) => image.url),
    descriptionImages: product.descriptionImages ?? [],
    rating,
    reviewCount: deduped.length,
    reviews: deduped,
    badge: product.badge ?? null,
    details: product.details ?? [],
    specs: product.specs ?? [],
  }
}

async function getExternalReviewsMap(db, productIds) {
  if (!productIds.length) return new Map()
  const rows = await db.collection('reviews').find({
    productId: { $in: productIds },
    status: { $in: ['APPROVED', undefined, null] },
  }).sort({ createdAt: -1 }).toArray()
  const map = new Map()
  for (const r of rows) {
    const key = r.productId.toHexString()
    const list = map.get(key) ?? []
    list.push({
      author: r.author ?? 'Customer',
      rating: r.rating ?? 0,
      title: r.title ?? '',
      body: r.body ?? '',
      images: Array.isArray(r.images) ? r.images : [],
      createdAt: toIsoDate(r.createdAt),
    })
    map.set(key, list)
  }
  return map
}

async function queryProducts(match = {}, options = {}) {
  const db = await getDb()
  const pipeline = [
    { $match: { status: 'ACTIVE', ...match } },
    productLookup,
    categoryUnwind,
    sellerLookup,
    sellerUnwind,
    ...(options.category ? [{ $match: { 'categoryDoc.slug': options.category } }] : []),
    { $sort: { featured: -1, position: 1, name: 1 } },
  ]

  if (options.limit) pipeline.push({ $limit: options.limit })

  const products = await db.collection('products').aggregate(pipeline).toArray()
  const reviewMap = await getExternalReviewsMap(db, products.map((p) => p._id))
  return products.map((p) => serializeProduct(p, reviewMap.get(p._id.toHexString()) ?? []))
}

export async function findActiveProducts({ category } = {}) {
  return queryProducts({}, { category })
}

export async function findActiveProductsBySellerId(sellerId) {
  if (!ObjectId.isValid(sellerId)) return []
  return queryProducts({ sellerId: new ObjectId(sellerId) })
}

export async function findActiveProductBySlug(slug) {
  if (!slug || typeof slug !== 'string') return null

  const [product] = await queryProducts({ slug }, { limit: 1 })
  return product ?? null
}

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value ?? null
}

function serializeAdminProduct(product) {
  return {
    id: product._id.toHexString(),
    slug: product.slug,
    sku: product.sku ?? '',
    name: product.name,
    shortDescription: product.shortDescription ?? '',
    description: product.description ?? '',
    price: (product.priceCents ?? 0) / 100,
    compareAtPrice: product.compareAtPriceCents ? product.compareAtPriceCents / 100 : null,
    currency: product.currency ?? 'USD',
    stock: product.stock ?? 0,
    status: product.status ?? 'PENDING',
    featured: Boolean(product.featured),
    badge: product.badge ?? null,
    categoryId: product.categoryId?.toHexString?.() ?? product.categoryId ?? null,
    category: product.categoryDoc ? { name: product.categoryDoc.name, slug: product.categoryDoc.slug } : { name: '', slug: '' },
    sellerId: product.sellerId?.toHexString?.() ?? product.sellerId ?? null,
    seller: product.sellerDoc ? { name: product.sellerDoc.name, id: product.sellerDoc._id.toHexString() } : null,
    brand: product.brand ?? null,
    images: (product.images ?? []).map((image) => image.url),
    descriptionImages: product.descriptionImages ?? [],
    details: product.details ?? [],
    specs: product.specs ?? [],
    reviewCount: (product.reviews ?? []).length,
    position: product.position ?? 0,
    createdAt: toIso(product.createdAt),
  }
}

const adminLookups = [
  {
    $lookup: {
      from: 'categories',
      localField: 'categoryId',
      foreignField: '_id',
      as: 'categoryDoc',
    },
  },
  { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: 'sellers',
      localField: 'sellerId',
      foreignField: '_id',
      as: 'sellerDoc',
    },
  },
  { $unwind: { path: '$sellerDoc', preserveNullAndEmptyArrays: true } },
]

async function adminAggregate(match = []) {
  const db = await getDb()
  return db
    .collection('products')
    .aggregate([...match, ...adminLookups, { $sort: { createdAt: -1, position: 1 } }])
    .toArray()
}

export async function listAllProducts({ search, status, category, seller } = {}) {
  const match = []
  if (status && status !== 'ALL') match.push({ $match: { status } })
  if (category) match.push({ $match: { 'categoryDoc.slug': category } })
  if (seller && ObjectId.isValid(seller)) match.push({ $match: { sellerId: new ObjectId(seller) } })
  if (search) {
    const pattern = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    match.push({ $match: { $or: [{ name: pattern }, { sku: pattern }] } })
  }
  const db = await getDb()
  const rows = await db
    .collection('products')
    .aggregate([...adminLookups, ...match, { $sort: { createdAt: -1, position: 1 } }])
    .toArray()
  return rows.map(serializeAdminProduct)
}

export async function findProductById(id) {
  if (!ObjectId.isValid(id)) return null
  const rows = await adminAggregate([{ $match: { _id: new ObjectId(id) } }])
  return rows.length ? serializeAdminProduct(rows[0]) : null
}

function normalizeImages(input) {
  if (Array.isArray(input.images)) {
    return input.images
      .filter((url) => typeof url === 'string' && url)
      .slice(0, 10)
      .map((url, position) => ({ url, position }))
  }
  if (input.image) return [{ url: input.image, position: 0 }]
  return []
}

function normalizeStringList(input, max = 25) {
  if (!Array.isArray(input)) return []
  return input
    .filter((item) => typeof item === 'string' && item.trim())
    .slice(0, max)
    .map((item) => item.trim().slice(0, 300))
}

function normalizeSpecs(input) {
  if (!Array.isArray(input)) return []
  return input
    .filter((spec) => spec && typeof spec.label === 'string' && spec.label.trim() && typeof spec.value === 'string' && spec.value.trim())
    .slice(0, 30)
    .map((spec) => ({
      label: spec.label.trim().slice(0, 80),
      value: spec.value.trim().slice(0, 200),
    }))
}

function normalizeDescriptionImages(input) {
  if (!Array.isArray(input)) return []
  return input
    .filter((url) => typeof url === 'string' && url)
    .slice(0, 30)
    .map((url) => url.slice(0, 500))
}

function toCompareAtCents(compareAtPrice, price) {
  if (compareAtPrice === undefined || compareAtPrice === null) return null
  const compare = Number(compareAtPrice)
  if (!Number.isFinite(compare) || compare <= 0) return null
  const current = Number(price)
  if (Number.isFinite(current) && current > 0 && compare <= current) return null
  return Math.round(compare * 100)
}

function buildProductDoc(input, categoryId = null) {
  const now = new Date()
  return {
    slug: input.slug,
    sku: input.sku ?? '',
    name: input.name,
    shortDescription: input.shortDescription ?? '',
    description: input.description ?? '',
    priceCents: Math.round(Number(input.price) * 100),
    compareAtPriceCents: toCompareAtCents(input.compareAtPrice, input.price),
    currency: input.currency ?? 'USD',
    stock: Number(input.stock ?? 0),
    status: input.status ?? 'PENDING',
    featured: Boolean(input.featured),
    badge: input.badge ?? null,
    categoryId: categoryId ?? null,
    sellerId: ObjectId.isValid(input.sellerId) ? new ObjectId(input.sellerId) : null,
    images: normalizeImages(input),
    descriptionImages: normalizeDescriptionImages(input.descriptionImages),
    reviews: [],
    brand: input.brand ?? null,
    details: normalizeStringList(input.details),
    specs: normalizeSpecs(input.specs),
    position: Date.now(),
    createdAt: now,
    updatedAt: now,
  }
}

async function resolveCategory(db, categoryId) {
  if (!categoryId || !ObjectId.isValid(categoryId)) return null
  return db.collection('categories').findOne({ _id: new ObjectId(categoryId) })
}

export async function createProduct(input) {
  const db = await getDb()
  const category = await resolveCategory(db, input.categoryId)
  const result = await db.collection('products').insertOne(buildProductDoc(input, category?._id))
  return findProductById(result.insertedId.toHexString())
}

export async function createProductForSeller(sellerId, input) {
  if (!ObjectId.isValid(sellerId)) return null
  const db = await getDb()
  const category = await resolveCategory(db, input.categoryId)
  const result = await db.collection('products').insertOne(
    buildProductDoc({ ...input, sellerId }, category?._id),
  )
  return findProductById(result.insertedId.toHexString())
}

export async function updateProduct(id, input) {
  if (!ObjectId.isValid(id)) return null
  const db = await getDb()
  const changes = {}
  for (const key of ['slug', 'sku', 'name', 'shortDescription', 'description', 'badge', 'brand']) {
    if (input[key] !== undefined) changes[key] = input[key]
  }
  if (input.details !== undefined) changes.details = normalizeStringList(input.details)
  if (input.specs !== undefined) changes.specs = normalizeSpecs(input.specs)
  if (input.descriptionImages !== undefined) {
    changes.descriptionImages = normalizeDescriptionImages(input.descriptionImages)
  }
  if (input.price !== undefined) changes.priceCents = Math.round(Number(input.price) * 100)
  if (input.compareAtPrice !== undefined) {
    changes.compareAtPriceCents = toCompareAtCents(input.compareAtPrice, input.price)
  }
  if (input.stock !== undefined) changes.stock = Number(input.stock)
  if (input.featured !== undefined) changes.featured = Boolean(input.featured)
  if (input.status !== undefined) changes.status = input.status
  if (input.categoryId !== undefined && ObjectId.isValid(input.categoryId)) {
    changes.categoryId = new ObjectId(input.categoryId)
  }
  if (input.sellerId !== undefined) {
    changes.sellerId = ObjectId.isValid(input.sellerId) ? new ObjectId(input.sellerId) : null
  }
  if (input.images !== undefined || (input.image !== undefined && input.image)) {
    changes.images = normalizeImages(input)
  }
  changes.updatedAt = new Date()
  await db.collection('products').updateOne({ _id: new ObjectId(id) }, { $set: changes })
  return findProductById(id)
}

export async function setProductStatus(id, status) {
  return updateProduct(id, { status })
}

export async function findProductsBySellerId(sellerId) {
  if (!ObjectId.isValid(sellerId)) return []
  const rows = await adminAggregate([{ $match: { sellerId: new ObjectId(sellerId) } }])
  return rows.map(serializeAdminProduct)
}

export async function findProductForSeller(id, sellerId) {
  if (!ObjectId.isValid(id) || !ObjectId.isValid(sellerId)) return null
  const rows = await adminAggregate([
    { $match: { _id: new ObjectId(id), sellerId: new ObjectId(sellerId) } },
  ])
  return rows.length ? serializeAdminProduct(rows[0]) : null
}

export async function updateProductForSeller(id, sellerId, input) {
  const owned = await findProductForSeller(id, sellerId)
  if (!owned) return null
  return updateProduct(id, { ...input, status: 'PENDING' })
}

export async function deleteProduct(id) {
  if (!ObjectId.isValid(id)) return false
  const db = await getDb()
  const result = await db.collection('products').updateOne(
    { _id: new ObjectId(id) },
    { $set: { status: 'ARCHIVED', updatedAt: new Date() } },
  )
  return result.matchedCount > 0
}
