import crypto from 'node:crypto'
import { env } from '../config/env.js'
import { setPasswordReset } from '../models/customer.model.js'
import { sendMail } from './mailer.js'

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000 // 1 hour

export function hashPasswordResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

export function buildPasswordResetUrl(token) {
  return `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildResetEmail({ name, url }) {
  const safeName = escapeHtml(name || 'there')
  const safeUrl = escapeHtml(url)
  return {
    subject: 'Reset your password',
    html: `
      <div style="margin:0;padding:0;background:#F6F3FF;font-family:'DM Sans',Arial,Helvetica,sans-serif;">
        <div style="max-width:600px;margin:0 auto;padding:40px 20px;">
          <div style="background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #EDE7FF;">
            <div style="background:linear-gradient(135deg,#5122BE 0%,#7C4DFF 55%,#9E74FF 100%);padding:36px 32px 30px;text-align:center;">
              <div style="font-family:'Sora',Arial,sans-serif;font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">
                porse<span style="color:#FFAB6B;">commerce</span>
              </div>
              <h1 style="margin:18px 0 0;font-family:'Sora',Arial,sans-serif;font-size:26px;line-height:1.25;font-weight:700;color:#ffffff;">
                Forgot your password?
              </h1>
            </div>
            <div style="padding:32px;">
              <p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#0B0B0F;">Hi ${safeName},</p>
              <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#4B4B55;">
                We received a request to reset the password on your Porse Commerce account.
                Click the button below to choose a new password.
              </p>
              <p style="margin:0 0 26px;text-align:center;">
                <a href="${safeUrl}" style="display:inline-block;padding:14px 30px;background:#5122BE;color:#ffffff;text-decoration:none;border-radius:999px;font-family:'Sora',Arial,sans-serif;font-weight:700;font-size:15px;">
                  Reset my password
                </a>
              </p>
              <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#6B6B76;">
                This link expires in 1 hour and can only be used once. If the button does not work,
                paste this address into your browser:
              </p>
              <p style="margin:0 0 24px;font-size:12px;line-height:1.6;word-break:break-all;color:#6631E8;">${safeUrl}</p>
              <div style="border-top:1px solid #EDE7FF;padding-top:18px;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#6B6B76;">
                  If you didn’t request this, you can safely ignore this email — your password will not change.
                </p>
              </div>
            </div>
          </div>
          <p style="margin:18px 0 0;text-align:center;font-size:11px;color:#9A9AA5;">
            Porse Commerce · Considered objects for everyday living.
          </p>
        </div>
      </div>
    `,
  }
}

/**
 * Creates a one-time password reset token, stores only its hash, and emails
 * the link. Returns whether the provider accepted the message.
 */
export async function issuePasswordResetEmail(customer) {
  if (!customer?.id || !customer?.email) return { sent: false }

  const token = crypto.randomBytes(32).toString('hex')
  await setPasswordReset(customer.id, {
    tokenHash: hashPasswordResetToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  })

  const url = buildPasswordResetUrl(token)
  const { subject, html } = buildResetEmail({
    name: customer.firstName || customer.name,
    url,
  })

  const sent = await sendMail({ to: customer.email, subject, html })
  if (!sent && process.env.NODE_ENV !== 'production') {
    console.warn(`[dev] Password reset email was not sent. Open this link manually:\n${url}`)
  }
  return { sent }
}
