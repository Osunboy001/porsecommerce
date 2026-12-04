import { MAX_IMAGES, makeFilename, upload } from '../config/upload.js'
import { httpError } from '../lib/http-error.js'
import { saveUploads } from '../models/upload.model.js'

export function uploadImage(req, res, next) {
  upload.array('images', MAX_IMAGES)(req, res, async (error) => {
    if (error) {
      next(error)
      return
    }
    if (!req.files?.length) {
      next(httpError(400, 'No image files provided'))
      return
    }

    try {
      const files = req.files.map((file) => ({ ...file, filename: makeFilename(file) }))
      const filenames = await saveUploads(files)
      res.status(201).json({
        urls: filenames.map((filename) => `/api/uploads/${filename}`),
        count: filenames.length,
      })
    } catch (saveError) {
      next(saveError)
    }
  })
}
