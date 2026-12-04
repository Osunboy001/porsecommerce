import app from './app.js'
import { env } from './config/env.js'
import { closeDatabase, connectToDatabase } from './db/client.js'
import { isMailConfigured } from './lib/mailer.js'

try {
  await connectToDatabase()
  console.log('MongoDB connected')
} catch (error) {
  console.error('MongoDB connection failed:', error.message)
  process.exit(1)
}

if (!isMailConfigured()) {
  console.warn(
    'Email delivery is NOT configured. Set MAIL_FROM_EMAIL and BREVO_SMTP_USER (or BREVO_API_KEY) in .env to send verification and reset emails.',
  )
}

const server = app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`)
})

function shutdown() {
  server.close(async () => {
    await closeDatabase()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
