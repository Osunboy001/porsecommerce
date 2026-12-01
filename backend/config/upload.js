import fs from 'node:fs'
import path from 'node:path'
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

export const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, uploadDir),
    filename: (_req, file, done) => {
      const extension = extensions[file.mimetype] ?? '.bin'
      done(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${extension}`)
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_IMAGES },
  fileFilter: (_req, file, done) => {
    if (!extensions[file.mimetype]) {
      done(httpError(400, 'Only JPEG, PNG, GIF and WebP images are allowed'))
      return
    }
    done(null, true)
  },
})
