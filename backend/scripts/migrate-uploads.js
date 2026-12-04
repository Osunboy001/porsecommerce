import fs from 'node:fs'
import path from 'node:path'
import { closeDatabase, connectToDatabase } from '../db/client.js'
import { mimeExtensions, uploadDir } from '../config/upload.js'
import { saveUploads } from '../models/upload.model.js'

const BATCH_SIZE = 10

async function main() {
  await connectToDatabase()

  const filenames = fs
    .readdirSync(uploadDir)
    .filter((filename) => mimeExtensions[path.extname(filename).toLowerCase()])

  if (filenames.length === 0) {
    console.log(`No image files found in ${uploadDir}`)
    return
  }

  const files = filenames.map((filename) => {
    const filePath = path.join(uploadDir, filename)
    return {
      filename,
      mimetype: mimeExtensions[path.extname(filename).toLowerCase()],
      size: fs.statSync(filePath).size,
      buffer: fs.readFileSync(filePath),
    }
  })

  for (let index = 0; index < files.length; index += BATCH_SIZE) {
    const batch = files.slice(index, index + BATCH_SIZE)
    await saveUploads(batch)
    console.log(`Migrated ${Math.min(index + batch.length, files.length)}/${files.length}`)
  }

  console.log(`Stored ${files.length} image${files.length === 1 ? '' : 's'} in MongoDB.`)
}

main()
  .catch((error) => {
    console.error('Upload migration failed:', error.message)
    process.exitCode = 1
  })
  .finally(() => closeDatabase())
