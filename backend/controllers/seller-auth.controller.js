import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { env } from '../config/env.js'
import { logActivity } from '../models/activity.model.js'
import { findActiveProductsBySellerId } from '../models/product.model.js'
import {
  createSeller,
  findPublicSellerBySlug,
  findRawSellerByEmail,
  findSellerByEmail,
  findSellerBySlug,
  incrementSellerVerificationAttempts,
  markSellerEmailVerified,
  setSellerVerificationCode,
  verifySellerPassword,
} from '../models/seller.model.js'
import {
  codesMatch,
  issueVerificationCode,
  MAX_VERIFICATION_CODE_ATTEMPTS,
} from '../lib/email-verification.js'
import { isMailConfigured } from '../lib/mailer.js'
import { httpError } from '../lib/http-error.js'
import { parse } from '../lib/validate.js'

const signupSchema = z.object({
  name: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(120),
  email: z.string().email().max(200),
  phone: z.string().max(40).optional(),
  password: z.string().min(8).max(128),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res)
    } catch (error) {
      next(error)
    }
  }
}

function signToken(seller) {
  if (!env.jwtSecret) throw httpError(500, 'JWT_SECRET is not configured')
  return jwt.sign(
    { sub: seller.id, email: seller.email, status: seller.status, type: 'seller' },
    env.jwtSecret,
    { expiresIn: '8h' },
  )
}

async function sendSellerCode(rawSeller) {
  return issueVerificationCode(
    { id: rawSeller._id.toHexString(), email: rawSeller.email, name: rawSeller.ownerName || rawSeller.name },
    setSellerVerificationCode,
  )
}

export const signup = handle(async (req, res) => {
  const data = parse(signupSchema, req.body ?? {})
  const email = data.email.trim().toLowerCase()
  if (await findSellerByEmail(email)) throw httpError(409, 'An account with this email already exists')

  const passwordHash = await bcrypt.hash(data.password, 10)
  const baseSlug = slugify(data.name)
  const slug = (await findSellerBySlug(baseSlug)) ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug
  const seller = await createSeller({
    name: data.name,
    slug,
    ownerName: data.ownerName,
    email,
    phone: data.phone,
    passwordHash,
    commissionRate: 0,
    emailVerified: false,
    status: 'PENDING',
  })

  const raw = await findRawSellerByEmail(email)
  const verification = raw ? await sendSellerCode(raw) : { sent: false }

  await logActivity({
    action: 'CREATE',
    targetType: 'seller',
    targetId: seller.id,
    summary: `Seller application submitted by ${seller.name}`,
  })
  // No session token yet: the seller must confirm the 6-digit code first.
  res.status(201).json({
    verificationRequired: true,
    email: seller.email,
    verificationEmailSent: verification.sent,
    seller,
  })
})

export const login = handle(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body ?? {})
  const seller = await verifySellerPassword(email, password, bcrypt.compare)
  if (!seller) throw httpError(401, 'Invalid email or password')

  if (!seller.emailVerified) {
    const raw = await findRawSellerByEmail(seller.email)
    const verification = raw ? await sendSellerCode(raw) : { sent: false }
    throw httpError(403, 'Confirm your email address before signing in. We sent you a 6-digit code.', {
      requiresVerification: true,
      email: seller.email,
      verificationEmailSent: verification.sent,
    })
  }

  res.json({ token: signToken(seller), seller })
})

const verifyCodeSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code we emailed you'),
})

export const verifyEmailCode = handle(async (req, res) => {
  const { email, code } = parse(verifyCodeSchema, req.body ?? {})
  const normalizedEmail = email.trim().toLowerCase()
  const raw = await findRawSellerByEmail(normalizedEmail)
  if (!raw) throw httpError(400, 'That code is invalid or has expired')

  if (raw.emailVerified) {
    const seller = await markSellerEmailVerified(raw._id.toHexString()) ?? raw
    res.json({
      verified: true,
      alreadyVerified: true,
      token: signToken({ ...seller, id: raw._id.toHexString() }),
      seller,
    })
    return
  }

  const expiresAt = raw.emailVerificationCodeExpiresAt
  if (!expiresAt || new Date(expiresAt).getTime() < Date.now()) {
    throw httpError(400, 'That code has expired. Request a new one.')
  }

  const attempts = raw.emailVerificationCodeAttempts ?? 0
  if (attempts >= MAX_VERIFICATION_CODE_ATTEMPTS) {
    throw httpError(429, 'Too many incorrect attempts. Request a new code.')
  }

  if (!codesMatch(raw.emailVerificationCodeHash, raw.email, code)) {
    await incrementSellerVerificationAttempts(raw._id.toHexString())
    const remaining = MAX_VERIFICATION_CODE_ATTEMPTS - attempts - 1
    throw httpError(400, `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`)
  }

  const seller = await markSellerEmailVerified(raw._id.toHexString())
  res.json({ verified: true, token: signToken(seller), seller })
})

const resendCodeSchema = z.object({
  email: z.string().email(),
})

export const resendVerificationCode = handle(async (req, res) => {
  if (!isMailConfigured()) {
    throw httpError(503, 'Email delivery is not configured yet.')
  }
  const { email } = parse(resendCodeSchema, req.body ?? {})
  const raw = await findRawSellerByEmail(email.trim().toLowerCase())
  const generic = { message: 'If an account exists for that email, a new code has been sent.' }

  if (!raw || raw.emailVerified || raw.status === 'REJECTED') {
    res.json(generic)
    return
  }

  const sentAt = raw.emailVerificationCodeSentAt
  if (sentAt) {
    const waitMs = 60_000 - (Date.now() - new Date(sentAt).getTime())
    if (waitMs > 0) {
      throw httpError(429, `Please wait ${Math.ceil(waitMs / 1000)}s before requesting another code.`, {
        retryAfterSeconds: Math.ceil(waitMs / 1000),
      })
    }
  }

  const verification = await sendSellerCode(raw)
  res.json({ ...generic, verificationEmailSent: verification.sent })
})

export const me = handle(async (req, res) => {
  res.json({ seller: req.seller })
})

export const store = handle(async (req, res) => {
  const seller = await findPublicSellerBySlug(req.params.slug)
  if (!seller) throw httpError(404, 'Seller store not found')
  const products = await findActiveProductsBySellerId(seller.id)
  res.json({ seller, products })
})
