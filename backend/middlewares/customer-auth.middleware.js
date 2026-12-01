import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { findCustomerAuthById } from '../models/customer.model.js'
import { httpError } from '../lib/http-error.js'

export async function requireCustomerAuth(req, _res, next) {
  try {
    const header = req.headers.authorization ?? ''
    const [scheme, token] = header.split(' ')
    if (scheme !== 'Bearer' || !token || !env.jwtSecret) throw httpError(401, 'Authentication required')

    const payload = jwt.verify(token, env.jwtSecret)
    if (payload.type !== 'customer') throw httpError(401, 'Authentication required')

    const customer = await findCustomerAuthById(payload.sub)
    if (!customer || customer.status !== 'ACTIVE') throw httpError(401, 'Authentication required')

    req.customer = customer
    next()
  } catch (error) {
    next(error.status ? error : httpError(401, 'Invalid or expired session'))
  }
}
