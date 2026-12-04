import { env } from '../config/env.js'
import { isMailConfigured, sendMail } from '../lib/mailer.js'

const to = process.argv[2] || env.mailFromEmail

if (!isMailConfigured()) {
  console.error('Mail is not configured. Set MAIL_FROM_EMAIL and BREVO_SMTP_USER (or BREVO_API_KEY) in .env.')
  process.exit(1)
}

if (!to) {
  console.error('No recipient. Pass one: npm run mail:test -- you@example.com')
  process.exit(1)
}

console.log(`Sending a test email through Brevo to ${to}…`)

const sent = await sendMail({
  to,
  subject: 'Porse Commerce — Brevo test',
  html: '<p>If you can read this, Brevo email delivery is working. 🎉</p>',
})

if (sent) {
  console.log('Sent. Check the inbox (and spam folder).')
  process.exit(0)
}

console.error('Failed. The error details are printed above.')
process.exit(1)
