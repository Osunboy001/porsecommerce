import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { env } from '../config/env.js'
import { httpError } from '../lib/http-error.js'
import { parse } from '../lib/validate.js'
import { initializePayment, isFlutterwaveConfigured, verifyTransactionByReference } from '../lib/flutterwave.js'
import { createOrder, findOrderByIdempotencyKey, findOrderByTxRef, updateOrderPayment } from '../models/order.model.js'
import { findActiveProducts } from '../models/product.model.js'

const FREE_SHIPPING_THRESHOLD_CENTS = 10000
const SHIPPING_CENTS = 699

const initializeSchema = z.object({
  currency: z.enum(['USD', 'NGN']),
  customer: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    phone: z.string().trim().min(7).max(30),
    address: z.string().trim().min(4).max(200),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    country: z.string().trim().min(2).max(100),
    note: z.string().trim().max(300).optional().default(''),
  }),
  items: z
    .array(
      z.object({
        slug: z.string().min(1),
        quantity: z.number().int().positive().max(50),
      }),
    )
    .min(1)
    .max(50),
  // Client-generated per checkout attempt; retries with the same key return the
  // same pending payment link instead of creating another order/charge.
  idempotencyKey: z.string().min(8).max(100).optional(),
})

function paymentResponse(order) {
  return {
    link: order.paymentLink,
    txRef: order.txRef,
    orderId: order.id,
    amount: order.chargedAmount,
    currency: order.currency,
  }
}

async function settleOrder(order, transaction) {
  const paid =
    transaction.status === 'successful' &&
    Number(transaction.amount) >= Number(order.chargedAmount) - 0.01 &&
    String(transaction.currency ?? '').toUpperCase() === order.currency

  return updateOrderPayment(order.id, {
    paymentStatus: paid ? 'PAID' : 'FAILED',
    status: paid ? 'CONFIRMED' : 'PENDING',
    flutterwaveId: String(transaction.id ?? order.flutterwaveId ?? ''),
    ...(transaction.payment_type ? { paymentMethod: transaction.payment_type } : {}),
    ...(paid ? { paidAt: new Date() } : {}),
  })
}

export async function startPayment(req, res, next) {
  try {
    if (!isFlutterwaveConfigured()) {
      throw httpError(503, 'Flutterwave payments are not configured yet. Please try again later.')
    }

    const data = parse(initializeSchema, req.body ?? {})
    const catalog = await findActiveProducts()
    const bySlug = new Map(catalog.map((product) => [product.slug, product]))

    let subtotalCents = 0
    const items = []
    for (const { slug, quantity } of data.items) {
      const product = bySlug.get(slug)
      if (!product) throw httpError(400, `Product "${slug}" is no longer available.`)
      const unitCents = Math.round(Number(product.price) * 100)
      subtotalCents += unitCents * quantity
      items.push({
        slug: product.slug,
        sku: product.sku,
        name: product.name,
        image: product.image,
        unitUsd: unitCents / 100,
        quantity,
        lineUsd: (unitCents * quantity) / 100,
      })
    }

    const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_CENTS
    const subtotalUsd = subtotalCents / 100
    const shippingUsd = shippingCents / 100
    const totalUsd = (subtotalCents + shippingCents) / 100
    const rate = data.currency === 'NGN' ? env.ngnPerUsd : 1
    const chargedAmount = Math.round(totalUsd * rate * 100) / 100

    // Retry safety: a network timeout or repeated Pay click with the same key
    // reuses the existing pending payment link — never starts a second charge.
    if (data.idempotencyKey) {
      const existing = await findOrderByIdempotencyKey(data.idempotencyKey)
      if (existing) {
        if (existing.paymentStatus === 'PAID') {
          throw httpError(409, 'This order has already been paid. Check your orders for the receipt.')
        }
        const matches =
          existing.paymentStatus === 'PENDING' &&
          existing.paymentLink &&
          existing.chargedAmount === chargedAmount &&
          existing.currency === data.currency &&
          existing.customer?.email === data.customer.email
        if (!matches) {
          throw httpError(409, 'Checkout details changed. Please start a new payment.')
        }
        res.json(paymentResponse(existing))
        return
      }
    }

    const txRef = `porse-${Date.now()}-${randomBytes(4).toString('hex')}`
    const orderNumber = `POR-${Date.now().toString().slice(-6)}${randomBytes(2).toString('hex').toUpperCase()}`

    let order
    try {
      order = await createOrder({
      orderNumber,
      txRef,
      currency: data.currency,
      subtotalUsd,
      shippingUsd,
      totalUsd,
      chargedAmount,
      items,
      customer: {
        fullName: data.customer.fullName,
        email: data.customer.email,
        phone: data.customer.phone,
      },
      delivery: {
        address: data.customer.address,
        city: data.customer.city,
        state: data.customer.state,
        country: data.customer.country,
        note: data.customer.note,
      },
      ...(data.idempotencyKey ? { idempotencyKey: data.idempotencyKey } : {}),
    })
    } catch (error) {
      // Concurrent retries racing on the unique idempotencyKey: reuse the winner.
      if (error?.code === 11000 && data.idempotencyKey) {
        const existing = await findOrderByIdempotencyKey(data.idempotencyKey)
        if (existing?.paymentLink && existing.paymentStatus === 'PENDING') {
          res.json(paymentResponse(existing))
          return
        }
      }
      throw error
    }

    const result = await initializePayment({
      tx_ref: txRef,
      amount: chargedAmount,
      currency: data.currency,
      redirect_url: `${env.appUrl}/payment/callback?tx_ref=${encodeURIComponent(txRef)}`,
      customer: {
        email: data.customer.email,
        phonenumber: data.customer.phone,
        name: data.customer.fullName,
      },
      customizations: {
        title: 'Porse Commerce',
        description: `Order ${orderNumber}`,
      },
      meta: { orderId: order.id, orderNumber },
    })

    await updateOrderPayment(order.id, { flutterwaveId: String(result.id ?? ''), paymentLink: result.link })

    res.json({
      link: result.link,
      txRef,
      orderId: order.id,
      amount: chargedAmount,
      currency: data.currency,
    })
  } catch (error) {
    next(error)
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const order = await findOrderByTxRef(req.params.txRef)
    if (!order) throw httpError(404, 'Order not found.')

    if (order.paymentStatus === 'PAID') {
      res.json({ status: 'PAID', order })
      return
    }

    const transaction = await verifyTransactionByReference(order.txRef)
    const updated = await settleOrder(order, transaction)
    res.json({ status: updated.paymentStatus, order: updated })
  } catch (error) {
    next(error)
  }
}

export async function flutterwaveWebhook(req, res, next) {
  try {
    const hash = req.get('verif-hash')
    if (!env.flutterwaveWebhookHash || hash !== env.flutterwaveWebhookHash) {
      throw httpError(401, 'Invalid webhook signature.')
    }

    const txRef = req.body?.data?.tx_ref
    if (typeof txRef === 'string' && txRef) {
      const order = await findOrderByTxRef(txRef)
      if (order && order.paymentStatus !== 'PAID') {
        const transaction = await verifyTransactionByReference(txRef)
        await settleOrder(order, transaction)
      }
    }

    res.json({ status: 'received' })
  } catch (error) {
    next(error)
  }
}
