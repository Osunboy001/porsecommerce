import { MAX_IMAGES, upload } from '../config/upload.js'
import { httpError } from '../lib/http-error.js'

export function uploadImage(req, res, next) {
  upload.array('images', MAX_IMAGES)(req, res, (error) => {
    if (error) {
      next(error)
      return
    }
    if (!req.files?.length) {
      next(httpError(400, 'No image files provided'))
      return
    }
    res.status(201).json({
      urls: req.files.map((file) => `/api/uploads/${file.filename}`),
      count: req.files.length,
    })
  })
}
