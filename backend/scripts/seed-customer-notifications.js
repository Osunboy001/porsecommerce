import { MongoClient } from 'mongodb'
import { env } from '../config/env.js'

const client = new MongoClient(env.mongoUri)
await client.connect()
const db = client.db(env.mongoDbName)
const customers = await db.collection('customers').find({}).toArray()
const now = new Date()

const docs = customers.flatMap((c, i) => [
  {
    customerId: c._id,
    title: 'Welcome to your account',
    message: `Hi ${c.firstName || c.name || 'there'}, your account is ready.`,
    type: 'account',
    read: false,
    createdAt: new Date(now.getTime() - (i + 1) * 3600000),
  },
  {
    customerId: c._id,
    title: 'Order update',
    message: 'Check your recent orders for the latest delivery status.',
    type: 'order',
    read: i % 2 === 0,
    createdAt: new Date(now.getTime() - (i + 2) * 3600000),
  },
])

await db.collection('notifications').deleteMany({})
if (docs.length) await db.collection('notifications').insertMany(docs)
await db.collection('notifications').createIndex({ customerId: 1, createdAt: -1 })
console.log(`Seeded ${docs.length} notifications for ${customers.length} customers`)
await client.close()
