import { z } from 'zod'
import { parse } from '../lib/validate.js'
import { httpError } from '../lib/http-error.js'
import {
  createReview,
  hasPurchasedProduct,
  listCustomerReviews,
  listPurchasedProductsForReview,
  updateReview,
} from '../models/review.model.js'
import { ObjectId } from 'mongodb'
import { getDb } from '../db/client.js'

const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional().default(''),
  body: z.string().min(1).max(2000),
  images: z.array(z.string()).max(5).optional().default([]),
})

const updateSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  title: z.string().max(120).optional(),
  body: z.string().min(1).max(2000).optional(),
  images: z.array(z.string()).max(5).optional(),
})

function handle(fn) {
  return async (req, res, next) => {
    try { await fn(req, res) } catch (e) { next(e) }
  }
}

export const eligible = handle(async (req, res) => {
  res.json(await listPurchasedProductsForReview(req.customer.id))
})

export const list = handle(async (req, res) => {
  res.json(await listCustomerReviews(req.customer.id))
})

export const create = handle(async (req, res) => {
  const data = parse(reviewSchema, req.body ?? {})
  if (!ObjectId.isValid(data.productId)) throw httpError(400, 'Invalid product')
  const purchased = await hasPurchasedProduct(req.customer.id, data.productId)
  if (!purchased) throw httpError(403, 'You can only review products you have purchased')

  const db = await getDb()
  const existing = await db.collection('reviews').findOne({
    customerId: new ObjectId(req.customer.id),
    productId: new ObjectId(data.productId),
  })
  if (existing) throw httpError(409, 'You have already reviewed this product')

  const review = await createReview({
    customerId: req.customer.id,
    customerName: req.customer.name || `${req.customer.firstName} ${req.customer.lastName}`.trim(),
    ...data,
  })
  res.status(201).json(review)
})

export const update = handle(async (req, res) => {
  const data = parse(updateSchema, req.body ?? {})
  if (!Object.keys(data).length) throw httpError(400, 'No changes provided')
  const review = await updateReview(req.params.id, req.customer.id, data)
  if (!review) throw httpError(404, 'Review not found')
  res.json(review)
})
