import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

let idempotencyIndexReady = false

async function ordersCol() {
  const db = await getDb()
  const col = db.collection('orders')
  if (!idempotencyIndexReady) {
    await col.createIndex({ idempotencyKey: 1 }, { unique: true, sparse: true })
    idempotencyIndexReady = true
  }
  return col
}

function toIso(value) {
  if (!value) return null
  return value instanceof Date ? value.toISOString() : value
}

function serializeOrder(order) {
  return {
    id: order._id.toHexString(),
    orderNumber: order.orderNumber ?? '',
    txRef: order.txRef ?? '',
    status: order.status ?? 'PENDING',
    paymentStatus: order.paymentStatus ?? 'PENDING',
    currency: order.currency ?? 'USD',
    subtotalUsd: order.subtotalUsd ?? 0,
    shippingUsd: order.shippingUsd ?? 0,
    totalUsd: order.totalUsd ?? 0,
    chargedAmount: order.chargedAmount ?? 0,
    customer: order.customer ?? {},
    delivery: order.delivery ?? {},
    items: order.items ?? [],
    flutterwaveId: order.flutterwaveId ?? null,
    paymentLink: order.paymentLink ?? null,
    paymentMethod: order.paymentMethod ?? null,
    createdAt: toIso(order.createdAt),
    updatedAt: toIso(order.updatedAt),
    paidAt: toIso(order.paidAt),
  }
}

export async function createOrder(order) {
  const now = new Date()
  const doc = { ...order, status: 'PENDING', paymentStatus: 'PENDING', createdAt: now, updatedAt: now }
  const result = await (await ordersCol()).insertOne(doc)
  return serializeOrder({ ...doc, _id: result.insertedId })
}

export async function findOrderByTxRef(txRef) {
  const order = await (await ordersCol()).findOne({ txRef })
  return order ? serializeOrder(order) : null
}

export async function findOrderByIdempotencyKey(key) {
  if (!key) return null
  const order = await (await ordersCol()).findOne({ idempotencyKey: key })
  return order ? serializeOrder(order) : null
}

export async function findOrderById(id) {
  if (!ObjectId.isValid(id)) return null
  const order = await (await ordersCol()).findOne({ _id: new ObjectId(id) })
  return order ? serializeOrder(order) : null
}

export async function updateOrderPayment(id, updates) {
  if (!ObjectId.isValid(id)) return null
  const order = await (await ordersCol()).findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...updates, updatedAt: new Date() } },
    { returnDocument: 'after' },
  )
  return order ? serializeOrder(order) : null
}
