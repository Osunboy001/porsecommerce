import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value ?? null
}

function serialize(seller, stats = {}) {
  if (!seller) return null
  return {
    id: seller._id.toHexString(),
    name: seller.name,
    slug: seller.slug,
    ownerName: seller.ownerName ?? '',
    email: seller.email ?? '',
    phone: seller.phone ?? '',
    status: seller.status ?? 'PENDING',
    emailVerified: Boolean(seller.emailVerified),
    commissionRate: seller.commissionRate ?? 0,
    rating: seller.rating ?? 0,
    productCount: stats.productCount ?? 0,
    orderCount: stats.orderCount ?? 0,
    revenue: (stats.revenueCents ?? 0) / 100,
    createdAt: toIso(seller.createdAt),
  }
}

function serializePublicSeller(seller) {
  if (!seller) return null
  return {
    id: seller._id.toHexString(),
    name: seller.name,
    slug: seller.slug,
    ownerName: seller.ownerName ?? '',
    rating: seller.rating ?? 0,
    status: seller.status ?? 'PENDING',
    createdAt: toIso(seller.createdAt),
  }
}

async function getStats(db) {
  const [products, orders] = await Promise.all([
    db.collection('products').find({}, { projection: { sellerId: 1 } }).toArray(),
    db.collection('orders').find({}, { projection: { sellerId: 1, totalCents: 1 } }).toArray(),
  ])
  const stats = new Map()
  for (const product of products) {
    const key = product.sellerId?.toHexString?.() ?? String(product.sellerId ?? '')
    const entry = stats.get(key) ?? { productCount: 0, orderCount: 0, revenueCents: 0 }
    entry.productCount += 1
    stats.set(key, entry)
  }
  for (const order of orders) {
    const key = order.sellerId?.toHexString?.() ?? String(order.sellerId ?? '')
    const entry = stats.get(key) ?? { productCount: 0, orderCount: 0, revenueCents: 0 }
    entry.orderCount += 1
    entry.revenueCents += order.totalCents ?? 0
    stats.set(key, entry)
  }
  return stats
}

export async function findSellerByEmail(email) {
  if (typeof email !== 'string') return null
  const db = await getDb()
  return serialize(await db.collection('sellers').findOne({ email: email.trim().toLowerCase() }))
}

// Raw document for auth flows that need verification hashes and _id.
export async function findRawSellerByEmail(email) {
  if (typeof email !== 'string') return null
  const db = await getDb()
  return db.collection('sellers').findOne({ email: email.trim().toLowerCase() })
}

export async function findSellerBySlug(slug) {
  if (typeof slug !== 'string') return null
  const db = await getDb()
  return db.collection('sellers').findOne({ slug })
}

export async function findPublicSellerBySlug(slug) {
  if (typeof slug !== 'string') return null
  const db = await getDb()
  return serializePublicSeller(await db.collection('sellers').findOne({ slug }))
}

export async function verifySellerPassword(email, password, compare) {
  if (typeof email !== 'string' || typeof password !== 'string') return null
  const db = await getDb()
  const seller = await db.collection('sellers').findOne({ email: email.trim().toLowerCase() })
  if (!seller || seller.status === 'REJECTED' || !seller.passwordHash) return null
  const matches = await compare(password, seller.passwordHash)
  return matches ? serialize(seller) : null
}

export async function listSellers() {
  const db = await getDb()
  const [sellers, stats] = await Promise.all([
    db.collection('sellers').find({}).sort({ createdAt: 1 }).toArray(),
    getStats(db),
  ])
  return sellers.map((seller) => serialize(seller, stats.get(seller._id.toHexString())))
}

export async function findSellerById(id) {
  if (!ObjectId.isValid(id)) return null
  const db = await getDb()
  const seller = await db.collection('sellers').findOne({ _id: new ObjectId(id) })
  if (!seller) return null
  const stats = await getStats(db)
  return serialize(seller, stats.get(seller._id.toHexString()))
}

export async function createSeller(data) {
  const db = await getDb()
  const now = new Date()
  const doc = {
    name: data.name,
    slug: data.slug,
    ownerName: data.ownerName ?? '',
    email: data.email ? data.email.trim().toLowerCase() : '',
    phone: data.phone ?? '',
    passwordHash: data.passwordHash ?? null,
    status: data.status ?? 'PENDING',
    emailVerified: Boolean(data.emailVerified),
    commissionRate: data.commissionRate ?? 0,
    rating: data.rating ?? 0,
    createdAt: now,
    updatedAt: now,
  }
  const result = await db.collection('sellers').insertOne(doc)
  return serialize({ ...doc, _id: result.insertedId })
}

async function sellersCol() {
  const db = await getDb()
  return db.collection('sellers')
}

export async function setSellerVerificationCode(id, { codeHash, expiresAt }) {
  if (!ObjectId.isValid(id)) return false
  const collection = await sellersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        emailVerificationCodeHash: codeHash,
        emailVerificationCodeExpiresAt: expiresAt,
        emailVerificationCodeSentAt: new Date(),
        emailVerificationCodeAttempts: 0,
        updatedAt: new Date(),
      },
    },
  )
  return true
}

export async function incrementSellerVerificationAttempts(id) {
  if (!ObjectId.isValid(id)) return
  const collection = await sellersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    { $inc: { emailVerificationCodeAttempts: 1 } },
  )
}

export async function markSellerEmailVerified(id) {
  if (!ObjectId.isValid(id)) return null
  const collection = await sellersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: { emailVerified: true, emailVerifiedAt: new Date(), updatedAt: new Date() },
      $unset: {
        emailVerificationCodeHash: '',
        emailVerificationCodeExpiresAt: '',
        emailVerificationCodeSentAt: '',
        emailVerificationCodeAttempts: '',
      },
    },
  )
  return findSellerById(id)
}

export async function updateSeller(id, updates) {
  if (!ObjectId.isValid(id)) return null
  const db = await getDb()
  const result = await db.collection('sellers').findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...updates, updatedAt: new Date() } },
    { returnDocument: 'after' },
  )
  return findSellerById(id).then((seller) => seller ?? serialize(result))
}
