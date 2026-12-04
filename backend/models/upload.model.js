import { Binary } from 'mongodb'
import { getDb } from '../db/client.js'

const COLLECTION = 'uploads'

export async function saveUploads(files) {
  if (!Array.isArray(files) || files.length === 0) return []

  const db = await getDb()
  const operations = files.map(({ filename, mimetype, size, buffer }) => ({
    updateOne: {
      filter: { _id: filename },
      update: {
        $set: {
          filename,
          contentType: mimetype,
          size,
          data: new Binary(buffer),
          createdAt: new Date(),
        },
      },
      upsert: true,
    },
  }))

  await db.collection(COLLECTION).bulkWrite(operations)
  return files.map((file) => file.filename)
}

export async function findUpload(filename) {
  if (!filename) return null
  const db = await getDb()
  return db.collection(COLLECTION).findOne({ _id: filename })
}
