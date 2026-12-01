import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value ?? null
}

export async function listNotifications(customerId, { limit = 20 } = {}) {
  if (!ObjectId.isValid(customerId)) return []
  const db = await getDb()
  const rows = await db.collection('notifications')
    .find({ customerId: new ObjectId(customerId) })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray()
  return rows.map((n) => ({
    id: n._id.toHexString(),
    title: n.title ?? '',
    message: n.message ?? '',
    type: n.type ?? 'general',
    read: Boolean(n.read),
    createdAt: toIso(n.createdAt),
  }))
}

export async function markNotificationRead(customerId, id) {
  if (!ObjectId.isValid(customerId) || !ObjectId.isValid(id)) return false
  const db = await getDb()
  const result = await db.collection('notifications').updateOne(
    { _id: new ObjectId(id), customerId: new ObjectId(customerId) },
    { $set: { read: true } },
  )
  return result.matchedCount > 0
}
