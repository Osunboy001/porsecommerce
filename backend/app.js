import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import { uploadDir } from './config/upload.js'
import apiRouter from './routers/index.js'
import uploadRouter from './routers/upload.router.js'
import { notFound } from './middlewares/notFound.middleware.js'
import { errorHandler } from './middlewares/error.middleware.js'

const app = express()

app.use(cors({ origin: env.webUrl }))
// Voice notes are sent as base64 inline audio to Gemini.
app.use(express.json({ limit: '10mb' }))

app.use('/api/uploads', uploadRouter)
app.use('/api/uploads', express.static(uploadDir, { maxAge: '7d' }))
app.use('/api', apiRouter)

app.use(notFound)
app.use(errorHandler)

export default app
