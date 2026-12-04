import fs from 'node:fs'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import { httpError } from '../lib/http-error.js'

const here = path.dirname(fileURLToPath(import.meta.url))
export const uploadDir = path.resolve(here, '../../uploads')
export const MAX_IMAGES = 10

fs.mkdirSync(uploadDir, { recursive: true })

const extensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
}

export const mimeExtensions = Object.fromEntries(
  Object.entries(extensions).map(([mime, extension]) => [extension, mime]),
)

export function makeFilename(file) {
  const extension = extensions[file.mimetype] ?? '.bin'
  return `${Date.now()}-${randomBytes(5).toString('hex')}${extension}`
}

export const upload = multer({
  // Files are kept in memory so they can be written to MongoDB. Uploaded
  // images must survive restarts and be readable from every API instance.
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_IMAGES },
  fileFilter: (_req, file, done) => {
    if (!extensions[file.mimetype]) {
      done(httpError(400, 'Only JPEG, PNG, GIF and WebP images are allowed'))
      return
    }
    done(null, true)
  },
})
