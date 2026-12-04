import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value ?? null
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function serializeCustomer(customer, stats = {}) {
  if (!customer) return null
  return {
    id: customer._id.toHexString(),
    name: customer.name,
    firstName: customer.firstName ?? '',
    lastName: customer.lastName ?? '',
    email: customer.email,
    phone: customer.phone ?? '',
    address: customer.address ?? '',
    city: customer.city ?? '',
    state: customer.state ?? '',
    country: customer.country ?? '',
    status: customer.status ?? 'ACTIVE',
    emailVerified: Boolean(customer.emailVerified),
    orderCount: stats.orderCount ?? 0,
    totalSpent: (stats.totalCents ?? 0) / 100,
    createdAt: toIso(customer.createdAt),
  }
}

async function getOrderStats(db) {
  const orders = await db.collection('orders').find({}, { projection: { customerId: 1, totalCents: 1 } }).toArray()
  const stats = new Map()
  for (const order of orders) {
    const key = order.customerId?.toHexString?.() ?? String(order.customerId ?? '')
    const entry = stats.get(key) ?? { orderCount: 0, totalCents: 0 }
    entry.orderCount += 1
    entry.totalCents += order.totalCents ?? 0
    stats.set(key, entry)
  }
  return stats
}

async function customersCol() {
  const db = await getDb()
  return db.collection('customers')
}

export async function listCustomers({ search, status } = {}) {
  const db = await getDb()
  const filter = {}
  if (status && ['ACTIVE', 'SUSPENDED'].includes(status)) filter.status = status
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }]
  }
  const [customers, stats] = await Promise.all([
    db.collection('customers').find(filter).sort({ createdAt: -1 }).toArray(),
    getOrderStats(db),
  ])
  return customers.map((customer) => serializeCustomer(customer, stats.get(customer._id.toHexString())))
}

export async function findCustomerById(id) {
  if (!ObjectId.isValid(id)) return null
  const db = await getDb()
  const [customer, stats] = await Promise.all([
    db.collection('customers').findOne({ _id: new ObjectId(id) }),
    getOrderStats(db),
  ])
  return serializeCustomer(customer, stats.get(id))
}

export async function findCustomerAuthById(id) {
  if (!ObjectId.isValid(id)) return null
  const collection = await customersCol()
  const customer = await collection.findOne({ _id: new ObjectId(id) })
  return serializeCustomer(customer)
}

export async function findCustomerByEmail(email) {
  if (typeof email !== 'string') return null
  const collection = await customersCol()
  return collection.findOne({ email: email.trim().toLowerCase() })
}

export async function createCustomer(data) {
  const collection = await customersCol()
  const now = new Date()
  const doc = {
    name: data.name,
    firstName: data.firstName ?? '',
    lastName: data.lastName ?? '',
    email: data.email.trim().toLowerCase(),
    phone: data.phone ?? '',
    address: data.address ?? '',
    city: data.city ?? '',
    state: data.state ?? '',
    country: data.country ?? '',
    passwordHash: data.passwordHash,
    status: 'ACTIVE',
    emailVerified: Boolean(data.emailVerified),
    createdAt: now,
    updatedAt: now,
  }
  const result = await collection.insertOne(doc)
  return serializeCustomer({ ...doc, _id: result.insertedId })
}

export async function verifyCustomerPassword(email, password, compare) {
  if (typeof email !== 'string' || typeof password !== 'string') return null
  const collection = await customersCol()
  const customer = await collection.findOne({ email: email.trim().toLowerCase() })
  if (!customer || customer.status !== 'ACTIVE' || !customer.passwordHash) return null
  const matches = await compare(password, customer.passwordHash)
  return matches ? serializeCustomer(customer) : null
}

export async function setEmailVerification(id, { tokenHash, expiresAt }) {
  if (!ObjectId.isValid(id)) return false
  const collection = await customersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: expiresAt,
        updatedAt: new Date(),
      },
    },
  )
  return true
}

export async function setEmailVerificationCode(id, { codeHash, expiresAt }) {
  if (!ObjectId.isValid(id)) return false
  const collection = await customersCol()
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

export async function incrementEmailVerificationAttempts(id) {
  if (!ObjectId.isValid(id)) return
  const collection = await customersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    { $inc: { emailVerificationCodeAttempts: 1 } },
  )
}

export async function findCustomerByVerificationTokenHash(tokenHash) {
  if (typeof tokenHash !== 'string' || !tokenHash) return null
  const collection = await customersCol()
  return collection.findOne({ emailVerificationTokenHash: tokenHash })
}

export async function markEmailVerified(id) {
  if (!ObjectId.isValid(id)) return null
  const collection = await customersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: { emailVerified: true, emailVerifiedAt: new Date(), updatedAt: new Date() },
      $unset: {
        emailVerificationTokenHash: '',
        emailVerificationExpiresAt: '',
        emailVerificationCodeHash: '',
        emailVerificationCodeExpiresAt: '',
        emailVerificationCodeSentAt: '',
        emailVerificationCodeAttempts: '',
      },
    },
  )
  return findCustomerById(id)
}

export async function setPasswordReset(id, { tokenHash, expiresAt }) {
  if (!ObjectId.isValid(id)) return false
  const collection = await customersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: expiresAt,
        updatedAt: new Date(),
      },
    },
  )
  return true
}

export async function findCustomerByPasswordResetTokenHash(tokenHash) {
  if (typeof tokenHash !== 'string' || !tokenHash) return null
  const collection = await customersCol()
  return collection.findOne({ passwordResetTokenHash: tokenHash })
}

export async function resetCustomerPassword(id, passwordHash) {
  if (!ObjectId.isValid(id)) return null
  const collection = await customersCol()
  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        passwordHash,
        // Clicking the emailed reset link also proves ownership of the address.
        emailVerified: true,
        emailVerifiedAt: new Date(),
        updatedAt: new Date(),
      },
      $unset: {
        passwordResetTokenHash: '',
        passwordResetExpiresAt: '',
        emailVerificationTokenHash: '',
        emailVerificationExpiresAt: '',
        emailVerificationCodeHash: '',
        emailVerificationCodeExpiresAt: '',
        emailVerificationCodeSentAt: '',
        emailVerificationCodeAttempts: '',
      },
    },
  )
  return findCustomerById(id)
}

export async function updateCustomer(id, updates) {
  if (!ObjectId.isValid(id)) return null
  const collection = await customersCol()
  const set = { ...updates, updatedAt: new Date() }
  await collection.updateOne({ _id: new ObjectId(id) }, { $set: set })
  return findCustomerById(id)
}

export async function listCustomerOrders(id, { limit } = {}) {
  if (!ObjectId.isValid(id)) return []
  const db = await getDb()
  const cursor = db.collection('orders').find({ customerId: new ObjectId(id) }).sort({ createdAt: -1 })
  if (limit) cursor.limit(limit)
  const orders = await cursor.toArray()
  return orders.map((order) => ({
    id: order._id.toHexString(),
    orderNumber: order.orderNumber ?? '',
    total: (order.totalCents ?? 0) / 100,
    status: order.status ?? 'PENDING',
    paymentStatus: order.paymentStatus ?? null,
    itemCount: (order.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0),
    createdAt: toIso(order.createdAt),
  }))
}

export async function getCustomerOverview(id) {
  if (!ObjectId.isValid(id)) return null
  const db = await getDb()
  const customerId = new ObjectId(id)
  const [customer, orders, wishlistCount, notifications] = await Promise.all([
    db.collection('customers').findOne({ _id: customerId }),
    db.collection('orders').find({ customerId }).sort({ createdAt: -1 }).toArray(),
    db.collection('wishlists').countDocuments({ customerId }),
    db.collection('notifications').find({ customerId }).sort({ createdAt: -1 }).limit(5).toArray(),
  ])
  if (!customer) return null

  const totalOrders = orders.length
  const pendingOrders = orders.filter((o) => ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED'].includes(o.status)).length
  const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED').length
  const recentOrders = orders.slice(0, 5).map((order) => ({
    id: order._id.toHexString(),
    orderNumber: order.orderNumber ?? '',
    total: (order.totalCents ?? 0) / 100,
    status: order.status ?? 'PENDING',
    paymentStatus: order.paymentStatus ?? null,
    itemCount: (order.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0),
    createdAt: toIso(order.createdAt),
  }))
  const recentNotifications = notifications.map((n) => ({
    id: n._id.toHexString(),
    title: n.title ?? '',
    message: n.message ?? '',
    type: n.type ?? 'general',
    read: Boolean(n.read),
    createdAt: toIso(n.createdAt),
  }))

  return {
    customer: serializeCustomer(customer),
    stats: { totalOrders, pendingOrders, deliveredOrders, wishlistCount },
    recentOrders,
    recentNotifications,
  }
}
