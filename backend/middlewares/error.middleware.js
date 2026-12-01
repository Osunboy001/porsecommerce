export function errorHandler(error, _req, res, _next) {
  if (error.status && error.status < 500) {
    res.status(error.status).json({ error: error.message })
    return
  }

  if (error.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'Each image must be 5MB or smaller'
        : error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT'
          ? 'You can upload up to 10 images at a time'
          : 'Invalid image upload'
    res.status(400).json({ error: message })
    return
  }

  if (error.code === 11000) {
    res.status(409).json({ error: 'A record with these details already exists' })
    return
  }

  console.error(error)
  res.status(500).json({ error: 'Internal server error' })
}
