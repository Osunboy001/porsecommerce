import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { env } from '../config/env.js'
import { logActivity } from '../models/activity.model.js'
import { findActiveProductsBySellerId } from '../models/product.model.js'
import {
  createSeller,
  findPublicSellerBySlug,
  findSellerByEmail,
  findSellerBySlug,
  verifySellerPassword,
} from '../models/seller.model.js'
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
    status: 'PENDING',
  })

  await logActivity({
    action: 'CREATE',
    targetType: 'seller',
    targetId: seller.id,
    summary: `Seller application submitted by ${seller.name}`,
  })
  res.status(201).json({ seller })
})

export const login = handle(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body ?? {})
  const seller = await verifySellerPassword(email, password, bcrypt.compare)
  if (!seller) throw httpError(401, 'Invalid email or password')
  if (!env.jwtSecret) throw httpError(500, 'JWT_SECRET is not configured')

  const token = jwt.sign(
    { sub: seller.id, email: seller.email, status: seller.status, type: 'seller' },
    env.jwtSecret,
    { expiresIn: '8h' },
  )
  res.json({ token, seller })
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
