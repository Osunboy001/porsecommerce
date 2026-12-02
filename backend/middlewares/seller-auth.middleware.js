import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { findSellerById } from '../models/seller.model.js'
import { httpError } from '../lib/http-error.js'

export async function requireSellerAuth(req, _res, next) {
  try {
    const header = req.headers.authorization ?? ''
    const [scheme, token] = header.split(' ')
    if (scheme !== 'Bearer' || !token || !env.jwtSecret) throw httpError(401, 'Authentication required')

    const payload = jwt.verify(token, env.jwtSecret)
    if (payload.type !== 'seller') throw httpError(401, 'Authentication required')

    const seller = await findSellerById(payload.sub)
    if (!seller || seller.status === 'REJECTED') throw httpError(401, 'Authentication required')

    req.seller = seller
    next()
  } catch (error) {
    next(error.status ? error : httpError(401, 'Invalid or expired session'))
  }
}
