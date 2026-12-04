import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email'

let smtpTransport = null

function getSmtpTransport() {
  if (smtpTransport) return smtpTransport
  smtpTransport = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    auth: {
      // Brevo's SMTP username is the email address the SMTP key was created for.
      user: env.brevoSmtpUser || env.mailFromEmail,
      pass: env.brevoSmtpKey,
    },
  })
  return smtpTransport
}

export function isMailConfigured() {
  return Boolean(env.mailFromEmail && (env.brevoApiKey || env.brevoSmtpKey))
}

async function sendViaApi({ to, subject, html }) {
  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      'api-key': env.brevoApiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: env.mailFromName, email: env.mailFromEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Brevo API responded ${response.status}${detail ? `: ${detail}` : ''}`)
  }
}

async function sendViaSmtp({ to, subject, html }) {
  await getSmtpTransport().sendMail({
    from: { name: env.mailFromName, address: env.mailFromEmail },
    to,
    subject,
    html,
  })
}

// Sends an email through Brevo. Never throws: email delivery failures are
// logged and reported to the caller as `false` so they cannot break a request.
export async function sendMail({ to, subject, html }) {
  if (!to) return false
  if (!env.mailFromEmail) {
    console.warn('Mail not configured: MAIL_FROM_EMAIL is empty')
    return false
  }

  try {
    if (env.brevoApiKey) {
      await sendViaApi({ to, subject, html })
    } else if (env.brevoSmtpKey) {
      await sendViaSmtp({ to, subject, html })
    } else {
      console.warn('Mail not configured: set BREVO_API_KEY or BREVO_SMTP_KEY')
      return false
    }
    return true
  } catch (error) {
    console.error('Email send failed:', error.message)
    return false
  }
}
