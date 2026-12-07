import https from 'node:https'
import { env } from '../config/env.js'

const BREVO_HOST = 'api.brevo.com'
const SEND_PATH = '/v3/smtp/email'
const REQUEST_TIMEOUT_MS = 15_000

// Opening a fresh TLS connection to Brevo can take several seconds on slow
// links, while a reused one answers in a few hundred milliseconds. Keep the
// sockets alive so signup/reset requests don't pay that cost every time.
const agent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 5,
})

function brevoRequest({ method, path, body }) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body)
    const headers = { 'api-key': env.brevoApiKey, Accept: 'application/json' }
    if (payload) {
      headers['Content-Type'] = 'application/json'
      headers['Content-Length'] = Buffer.byteLength(payload)
    }

    const request = https.request(
      { host: BREVO_HOST, port: 443, path, method, agent, headers },
      (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk) => {
          text += chunk
        })
        response.on('end', () => resolve({ status: response.statusCode ?? 0, text }))
      },
    )

    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error(`Brevo API timed out after ${REQUEST_TIMEOUT_MS}ms`))
    })
    request.on('error', reject)

    if (payload) request.write(payload)
    request.end()
  })
}

export function isMailConfigured() {
  return Boolean(env.mailFromEmail && env.brevoApiKey)
}

async function sendViaApi({ to, subject, html }) {
  const { status, text } = await brevoRequest({
    method: 'POST',
    path: SEND_PATH,
    body: {
      sender: { name: env.mailFromName, email: env.mailFromEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    },
  })

  if (status < 200 || status >= 300) {
    throw new Error(`Brevo API responded ${status}${text ? `: ${text}` : ''}`)
  }
}

// Opens the connection ahead of the first real email. Best effort: failures
// are ignored because the next sendMail call will simply reconnect.
export async function warmUpMailer() {
  if (!isMailConfigured()) return
  try {
    await brevoRequest({ method: 'GET', path: '/v3/account' })
  } catch {
    // Ignore — warming up is only an optimisation.
  }
}

// Sends an email through the Brevo REST API. Never throws: email delivery
// failures are logged and reported to the caller as `false` so they cannot
// break a request.
export async function sendMail({ to, subject, html }) {
  if (!to) return false
  if (!env.mailFromEmail) {
    console.warn('Mail not configured: MAIL_FROM_EMAIL is empty')
    return false
  }
  if (!env.brevoApiKey) {
    console.warn('Mail not configured: set BREVO_API_KEY')
    return false
  }

  try {
    await sendViaApi({ to, subject, html })
    return true
  } catch (error) {
    console.error('Email send failed:', error.message)
    return false
  }
}
