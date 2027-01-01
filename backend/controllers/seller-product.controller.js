import { z } from 'zod'
import { logActivity } from '../models/activity.model.js'
import {
  createProductForSeller,
  deleteProduct,
  findProductForSeller,
  findProductsBySellerId,
  updateProductForSeller,
} from '../models/product.model.js'
import { httpError } from '../lib/http-error.js'
import { parse, nullablePrice } from '../lib/validate.js'

const createSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().min(2).max(160).optional(),
  sku: z.string().max(60).optional(),
  shortDescription: z.string().max(300).optional(),
  description: z.string().max(10000).optional(),
  brand: z.string().trim().max(100).optional(),
  price: z.coerce.number().positive(),
  compareAtPrice: nullablePrice,
  stock: z.coerce.number().int().min(0).default(0),
  categoryId: z.string().optional(),
  image: z.string().optional(),
  images: z.array(z.string().min(1).max(500)).max(10).optional(),
  // Detailed product story shown under the description when a buyer opens the product.
  descriptionImages: z.array(z.string().min(1).max(500)).max(30).optional(),
  details: z.array(z.string().trim().min(1).max(300)).max(25).optional(),
  specs: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(200),
      }),
    )
    .max(30)
    .optional(),
  badge: z.string().max(40).optional(),
  featured: z.boolean().optional(),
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

function actor(req) {
  return { id: null, name: `${req.seller.name} (seller)` }
}

export const list = handle(async (req, res) => {
  res.json(await findProductsBySellerId(req.seller.id))
})

export const create = handle(async (req, res) => {
  const data = parse(createSchema, req.body ?? {})
  const product = await createProductForSeller(req.seller.id, {
    ...data,
    slug: data.slug ? slugify(data.slug) : slugify(data.name),
    status: 'PENDING',
  })
  if (!product) throw httpError(400, 'Seller account not found')
  await logActivity({
    admin: actor(req),
    action: 'CREATE',
    targetType: 'product',
    targetId: product.id,
    summary: `Seller ${req.seller.name} submitted product ${product.name}`,
  })
  res.status(201).json(product)
})

export const getOne = handle(async (req, res) => {
  const product = await findProductForSeller(req.params.id, req.seller.id)
  if (!product) throw httpError(404, 'Product not found')
  res.json(product)
})

export const update = handle(async (req, res) => {
  const existing = await findProductForSeller(req.params.id, req.seller.id)
  if (!existing) throw httpError(404, 'Product not found')

  const data = parse(createSchema.partial(), req.body ?? {})
  if (data.slug) data.slug = slugify(data.slug)
  const product = await updateProductForSeller(req.params.id, req.seller.id, data)
  if (!product) throw httpError(404, 'Product not found')

  await logActivity({
    admin: actor(req),
    action: 'UPDATE',
    targetType: 'product',
    targetId: product.id,
    summary: `Seller ${req.seller.name} updated product ${product.name}`,
  })
  res.json(product)
})

export const remove = handle(async (req, res) => {
  const product = await findProductForSeller(req.params.id, req.seller.id)
  if (!product) throw httpError(404, 'Product not found')
  await deleteProduct(req.params.id)
  await logActivity({
    admin: actor(req),
    action: 'DELETE',
    targetType: 'product',
    targetId: product.id,
    summary: `Seller ${req.seller.name} archived product ${product.name}`,
  })
  res.json({ ok: true })
})
