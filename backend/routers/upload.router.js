import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import { uploadDir } from '../config/upload.js'
import { findUpload } from '../models/upload.model.js'

const router = Router()
const filenamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

router.get('/:filename', async (req, res, next) => {
  try {
    const { filename } = req.params
    if (!filenamePattern.test(filename) || filename.includes('..')) {
      next()
      return
    }

    // Files uploaded before MongoDB storage (or already cached) are served
    // straight from disk by the static middleware that follows this router.
    const diskPath = path.join(uploadDir, filename)
    if (fs.existsSync(diskPath)) {
      next()
      return
    }

    const file = await findUpload(filename)
    if (!file) {
      next()
      return
    }

    // Cache the file locally so repeated requests avoid another database
    // round-trip. Failing to cache is harmless (read-only or ephemeral disk).
    fs.writeFile(diskPath, file.data.buffer, () => {})

    res.setHeader('Content-Type', file.contentType || 'application/octet-stream')
    res.setHeader('Content-Length', String(file.data.length()))
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable')
    res.send(file.data.buffer)
  } catch (error) {
    next(error)
  }
})

export default router
