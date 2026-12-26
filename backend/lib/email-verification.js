import crypto from 'node:crypto'
import { env } from '../config/env.js'
import { setEmailVerification, setEmailVerificationCode } from '../models/customer.model.js'
import { sendMail } from './mailer.js'

export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000

// 6-digit codes are short-lived and limited to a handful of attempts.
export const VERIFICATION_CODE_TTL_MS = 10 * 60 * 1000
export const MAX_VERIFICATION_CODE_ATTEMPTS = 5

export function hashVerificationToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

export function hashVerificationCode(email, code) {
  return crypto
    .createHash('sha256')
    .update(`${String(email).trim().toLowerCase()}:${String(code).trim()}`)
    .digest('hex')
}

export function codesMatch(expectedHash, email, code) {
  if (!expectedHash) return false
  const actual = Buffer.from(hashVerificationCode(email, code), 'hex')
  const expected = Buffer.from(expectedHash, 'hex')
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

export function buildVerificationUrl(token) {
  return `${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildVerificationEmail({ name, url }) {
  const safeName = escapeHtml(name || 'there')
  const safeUrl = escapeHtml(url)
  return {
    subject: 'Verify your email address',
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#1f2937;">
        <h2 style="margin:0 0 16px;font-size:22px;color:#111827;">Confirm your email</h2>
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
          Thanks for creating your Porse Commerce account. Please confirm this email address to finish setting it up.
        </p>
        <p style="margin:0 0 24px;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#7c3aed;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:15px;">
            Verify my email
          </a>
        </p>
        <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#6b7280;">
          This link expires in 24 hours. If the button does not work, paste this address into your browser:
        </p>
        <p style="margin:0 0 24px;font-size:12px;line-height:1.6;word-break:break-all;color:#6b7280;">${safeUrl}</p>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
          If you did not create this account, you can safely ignore this email.
        </p>
      </div>
    `,
  }
}

function buildVerificationCodeEmail({ name, code }) {
  const safeName = escapeHtml(name || 'there')
  const digits = escapeHtml(String(code).split('').join(' '))
  return {
    subject: `Your Porse confirmation code: ${code}`,
    html: `
      <div style="margin:0;padding:0;background:#F6F3FF;font-family:'DM Sans',Arial,Helvetica,sans-serif;">
        <div style="max-width:560px;margin:0 auto;padding:40px 20px;">
          <div style="background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #EDE7FF;">
            <div style="background:linear-gradient(135deg,#5122BE 0%,#7C4DFF 55%,#9E74FF 100%);padding:34px 32px 28px;text-align:center;">
              <div style="font-family:'Sora',Arial,sans-serif;font-size:21px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">
                porse<span style="color:#FFAB6B;">commerce</span>
              </div>
              <h1 style="margin:16px 0 0;font-family:'Sora',Arial,sans-serif;font-size:25px;line-height:1.25;font-weight:700;color:#ffffff;">
                Confirm your email
              </h1>
            </div>
            <div style="padding:32px;text-align:center;">
              <p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#0B0B0F;text-align:left;">Hi ${safeName},</p>
              <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#4B4B55;text-align:left;">
                Use the 6-digit code below to confirm your email address and finish creating your account.
              </p>
              <div style="margin:0 0 22px;padding:20px 12px;background:#F6F3FF;border:1px dashed #BFA6FF;border-radius:16px;">
                <div style="font-family:'Sora','Courier New',monospace;font-size:38px;font-weight:800;letter-spacing:8px;color:#5122BE;">
                  ${digits}
                </div>
              </div>
              <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#6B6B76;">
                This code expires in <strong style="color:#0B0B0F;">10 minutes</strong>. Never share it with anyone.
              </p>
              <div style="border-top:1px solid #EDE7FF;padding-top:18px;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#6B6B76;">
                  If you didn’t try to create a Porse Commerce account, you can ignore this email.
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
 * Creates a fresh verification token for a customer, stores only its hash,
 * and emails the link. Returns whether the email was accepted by the provider.
 */
export async function issueVerificationEmail(customer) {
  if (!customer?.id || !customer?.email) return { sent: false }

  const token = crypto.randomBytes(32).toString('hex')
  await setEmailVerification(customer.id, {
    tokenHash: hashVerificationToken(token),
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
  })

  const url = buildVerificationUrl(token)
  const { subject, html } = buildVerificationEmail({
    name: customer.firstName || customer.name,
    url,
  })

  const sent = await sendMail({ to: customer.email, subject, html })
  if (!sent && process.env.NODE_ENV !== 'production') {
    console.warn(`[dev] Verification email was not sent. Open this link manually:\n${url}`)
  }
  return { sent }
}

/**
 * Generates a 6-digit code, stores only its hash, and emails it. Returns
 * whether the provider accepted the message.
 */
export async function issueVerificationCode(customer, setCode = setEmailVerificationCode) {
  if (!customer?.id || !customer?.email) return { sent: false, code: null }

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')
  await setCode(customer.id, {
    codeHash: hashVerificationCode(customer.email, code),
    expiresAt: new Date(Date.now() + VERIFICATION_CODE_TTL_MS),
  })

  const { subject, html } = buildVerificationCodeEmail({
    name: customer.firstName || customer.name,
    code,
  })

  const sent = await sendMail({ to: customer.email, subject, html })
  if (!sent && process.env.NODE_ENV !== 'production') {
    console.warn(`[dev] Confirmation email was not sent. Code for ${customer.email}: ${code}`)
  }
  return { sent, code }
}
