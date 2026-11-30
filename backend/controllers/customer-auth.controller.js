import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { env } from '../config/env.js'
import { createCustomer, findCustomerByEmail, findCustomerById, getCustomerOverview, updateCustomer, verifyCustomerPassword } from '../models/customer.model.js'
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
  const token = signToken(customer)
  res.status(201).json({ token, customer })
})

export const login = handle(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body ?? {})
  const customer = await verifyCustomerPassword(email, password, bcrypt.compare)
  if (!customer) throw httpError(401, 'Invalid email or password')
  const token = signToken(customer)
  res.json({ token, customer })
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
