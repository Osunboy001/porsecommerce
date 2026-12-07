import app from './app.js'
import { env } from './config/env.js'
import { closeDatabase, connectToDatabase } from './db/client.js'
import { isMailConfigured, warmUpMailer } from './lib/mailer.js'

try {
  await connectToDatabase()
  console.log('MongoDB connected')
} catch (error) {
  console.error('MongoDB connection failed:', error.message)
  process.exit(1)
}

if (!isMailConfigured()) {
  console.warn(
    'Email delivery is NOT configured. Set MAIL_FROM_EMAIL and BREVO_API_KEY in .env to send verification and reset emails.',
  )
}

const server = app.listen(env.port, () => {
  //  port currently in .env
  console.log(`API listening on http://localhost:${env.port}`)
  // Warm up the Brevo connection in the background so the first email after a
  // restart doesn't wait for a slow TLS handshake.
  warmUpMailer()
})

function shutdown() {
  server.close(async () => {
    await closeDatabase()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
