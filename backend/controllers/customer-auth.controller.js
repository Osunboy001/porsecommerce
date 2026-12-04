import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { env } from '../config/env.js'
import {
  createCustomer,
  findCustomerByEmail,
  findCustomerByPasswordResetTokenHash,
  findCustomerByVerificationTokenHash,
  findCustomerById,
  getCustomerOverview,
  incrementEmailVerificationAttempts,
  markEmailVerified,
  resetCustomerPassword,
  updateCustomer,
  verifyCustomerPassword,
} from '../models/customer.model.js'
import {
  codesMatch,
  hashVerificationToken,
  issueVerificationCode,
  MAX_VERIFICATION_CODE_ATTEMPTS,
} from '../lib/email-verification.js'
import { hashPasswordResetToken, issuePasswordResetEmail } from '../lib/password-reset.js'
import { isMailConfigured } from '../lib/mailer.js'
import { addToWishlist, listWishlist, removeFromWishlist } from '../models/wishlist.model.js'
import { listNotifications, markNotificationRead } from '../models/notification.model.js'
import { listCustomerOrders } from '../models/customer.model.js'
import { parse } from '../lib/validate.js'
import { httpError } from '../lib/http-error.js'
import { strongPasswordSchema } from '../lib/password.js'

const registerSchema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  email: z.string().email(),
  phone: z.string().min(5).max(40),
  address: z.string().min(3).max(200),
  city: z.string().min(1).max(80),
  state: z.string().min(1).max(80),
  country: z.string().min(1).max(80),
  password: strongPasswordSchema(z),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

const updateProfileSchema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  phone: z.string().min(5).max(40),
  address: z.string().min(3).max(200),
  city: z.string().min(1).max(80),
  state: z.string().min(1).max(80),
  country: z.string().min(1).max(80),
})

function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res)
    } catch (error) {
      next(error)
    }
  }
}

function signToken(customer) {
  if (!env.jwtSecret) throw httpError(500, 'JWT_SECRET is not configured')
  return jwt.sign(
    { sub: customer.id, email: customer.email, type: 'customer' },
    env.jwtSecret,
    { expiresIn: '7d' },
  )
}

export const register = handle(async (req, res) => {
  const data = parse(registerSchema, req.body ?? {})
  const email = data.email.trim().toLowerCase()
  if (await findCustomerByEmail(email)) throw httpError(409, 'An account with this email already exists')

  const passwordHash = await bcrypt.hash(data.password, 10)
  const customer = await createCustomer({
    ...data,
    email,
    name: `${data.firstName.trim()} ${data.lastName.trim()}`.trim(),
    passwordHash,
  })
  const verification = await issueVerificationCode(customer)
  // No session token yet: the customer must confirm the 6-digit code first.
  res.status(201).json({
    verificationRequired: true,
    email: customer.email,
    verificationEmailSent: verification.sent,
  })
})

export const login = handle(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body ?? {})
  const customer = await verifyCustomerPassword(email, password, bcrypt.compare)
  if (!customer) throw httpError(401, 'Invalid email or password')

  if (!customer.emailVerified) {
    // Send a fresh code and stop the login until the address is confirmed.
    const raw = await findCustomerByEmail(customer.email)
    if (raw) {
      const verification = await issueVerificationCode({
        id: raw._id.toHexString(),
        email: raw.email,
        firstName: raw.firstName,
        name: raw.name,
      })
      throw httpError(403, 'Confirm your email address before signing in. We sent you a 6-digit code.', {
        requiresVerification: true,
        email: customer.email,
        verificationEmailSent: verification.sent,
      })
    }
    throw httpError(403, 'Confirm your email address before signing in.', {
      requiresVerification: true,
      email: customer.email,
    })
  }

  const token = signToken(customer)
  res.json({ token, customer })
})

const verifyEmailSchema = z.object({
  token: z.string().min(10).max(256),
})

export const verifyEmail = handle(async (req, res) => {
  const { token } = parse(verifyEmailSchema, req.query ?? {})
  const customer = await findCustomerByVerificationTokenHash(hashVerificationToken(token))
  if (!customer) throw httpError(400, 'This verification link is invalid or has already been used')

  const expiresAt = customer.emailVerificationExpiresAt
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    throw httpError(400, 'This verification link has expired. Request a new one.')
  }

  if (customer.emailVerified) {
    res.json({ verified: true, alreadyVerified: true })
    return
  }

  const updated = await markEmailVerified(customer._id.toHexString())
  res.json({ verified: true, customer: updated })
})

const verifyCodeSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code we emailed you'),
})

export const verifyEmailCode = handle(async (req, res) => {
  const { email, code } = parse(verifyCodeSchema, req.body ?? {})
  const customer = await findCustomerByEmail(email.trim().toLowerCase())
  if (!customer) throw httpError(400, 'That code is invalid or has expired')

  if (customer.emailVerified) {
    const verified = await findCustomerById(customer._id.toHexString())
    res.json({ verified: true, alreadyVerified: true, token: signToken(verified), customer: verified })
    return
  }

  const expiresAt = customer.emailVerificationCodeExpiresAt
  if (!expiresAt || new Date(expiresAt).getTime() < Date.now()) {
    throw httpError(400, 'That code has expired. Request a new one.')
  }

  const attempts = customer.emailVerificationCodeAttempts ?? 0
  if (attempts >= MAX_VERIFICATION_CODE_ATTEMPTS) {
    throw httpError(429, 'Too many incorrect attempts. Request a new code.')
  }

  if (!codesMatch(customer.emailVerificationCodeHash, customer.email, code)) {
    await incrementEmailVerificationAttempts(customer._id.toHexString())
    const remaining = MAX_VERIFICATION_CODE_ATTEMPTS - attempts - 1
    throw httpError(400, `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`)
  }

  const verified = await markEmailVerified(customer._id.toHexString())
  res.json({ verified: true, token: signToken(verified), customer: verified })
})

const resendCodeSchema = z.object({
  email: z.string().email(),
})

export const resendVerificationCode = handle(async (req, res) => {
  if (!isMailConfigured()) {
    throw httpError(503, 'Email delivery is not configured yet.')
  }
  const { email } = parse(resendCodeSchema, req.body ?? {})
  const customer = await findCustomerByEmail(email.trim().toLowerCase())
  const generic = { message: 'If an account exists for that email, a new code has been sent.' }

  if (!customer || customer.emailVerified || customer.status !== 'ACTIVE') {
    res.json(generic)
    return
  }

  const sentAt = customer.emailVerificationCodeSentAt
  if (sentAt) {
    const waitMs = 60_000 - (Date.now() - new Date(sentAt).getTime())
    if (waitMs > 0) {
      const retryAfterSeconds = Math.ceil(waitMs / 1000)
      throw httpError(429, `Please wait ${retryAfterSeconds}s before requesting another code.`, {
        retryAfterSeconds,
      })
    }
  }

  const verification = await issueVerificationCode({
    id: customer._id.toHexString(),
    email: customer.email,
    firstName: customer.firstName,
    name: customer.name,
  })
  res.json({ ...generic, verificationEmailSent: verification.sent })
})

const forgotPasswordSchema = z.object({
  email: z.string().email(),
})

const resetPasswordSchema = z.object({
  token: z.string().min(10).max(512),
  password: strongPasswordSchema(z),
})

export const forgotPassword = handle(async (req, res) => {
  if (!isMailConfigured()) {
    throw httpError(503, 'Email delivery is not configured. Set BREVO credentials and MAIL_FROM_EMAIL in .env.')
  }
  const { email } = parse(forgotPasswordSchema, req.body ?? {})
  const customer = await findCustomerByEmail(email.trim().toLowerCase())

  // Respond the same way whether or not the account exists, so this endpoint
  // cannot be used to discover registered email addresses.
  if (customer && customer.status === 'ACTIVE') {
    await issuePasswordResetEmail({
      id: customer._id.toHexString(),
      email: customer.email,
      firstName: customer.firstName,
      name: customer.name,
    })
  }

  res.json({
    message: 'If an account exists for that email, a password reset link has been sent.',
  })
})

export const resetPassword = handle(async (req, res) => {
  const { token, password } = parse(resetPasswordSchema, req.body ?? {})
  const customer = await findCustomerByPasswordResetTokenHash(hashPasswordResetToken(token))
  if (!customer) throw httpError(400, 'This reset link is invalid or has already been used')

  const expiresAt = customer.passwordResetExpiresAt
  if (!expiresAt || new Date(expiresAt).getTime() < Date.now()) {
    throw httpError(400, 'This reset link has expired. Request a new one.')
  }

  const passwordHash = await bcrypt.hash(password, 10)
  await resetCustomerPassword(customer._id.toHexString(), passwordHash)
  res.json({ message: 'Your password has been reset. You can now sign in.' })
})

export const resendVerification = handle(async (req, res) => {
  const customer = await findCustomerById(req.customer.id)
  if (!customer) throw httpError(404, 'Customer not found')
  if (customer.emailVerified) {
    res.json({ alreadyVerified: true, verificationEmailSent: false })
    return
  }

  const verification = await issueVerificationCode(customer)
  if (!verification.sent) {
    throw httpError(502, 'Could not send the confirmation code. Please try again later.')
  }
  res.json({ verificationEmailSent: true })
})

export const me = handle(async (req, res) => {
  const customer = await findCustomerById(req.customer.id)
  res.json({ customer })
})

export const updateMe = handle(async (req, res) => {
  const data = parse(updateProfileSchema, req.body ?? {})
  const customer = await updateCustomer(req.customer.id, {
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    name: `${data.firstName.trim()} ${data.lastName.trim()}`.trim(),
    phone: data.phone.trim(),
    address: data.address.trim(),
    city: data.city.trim(),
    state: data.state.trim(),
    country: data.country.trim(),
  })
  if (!customer) throw httpError(404, 'Customer not found')
  res.json({ customer })
})

export const overview = handle(async (req, res) => {
  const data = await getCustomerOverview(req.customer.id)
  if (!data) throw httpError(404, 'Customer not found')
  res.json(data)
})

export const orders = handle(async (req, res) => {
  res.json(await listCustomerOrders(req.customer.id))
})

export const wishlist = handle(async (req, res) => {
  res.json(await listWishlist(req.customer.id))
})

export const addWishlist = handle(async (req, res) => {
  const schema = z.object({ productId: z.string().min(1) })
  const { productId } = parse(schema, req.body ?? {})
  const result = await addToWishlist(req.customer.id, productId)
  if (!result) throw httpError(404, 'Product not found')
  res.status(result.alreadyExists ? 200 : 201).json(result)
})

export const removeWishlist = handle(async (req, res) => {
  const removed = await removeFromWishlist(req.customer.id, req.params.productId)
  if (!removed) throw httpError(404, 'Wishlist item not found')
  res.status(204).end()
})

export const notifications = handle(async (req, res) => {
  res.json(await listNotifications(req.customer.id))
})

export const readNotification = handle(async (req, res) => {
  const ok = await markNotificationRead(req.customer.id, req.params.id)
  if (!ok) throw httpError(404, 'Notification not found')
  res.json({ ok: true })
})
