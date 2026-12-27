import { verifyTurnstileToken } from '../lib/turnstile.js'

export async function requireTurnstile(req, _res, next) {
  try {
    await verifyTurnstileToken(req.body?.turnstileToken, req.ip)
    next()
  } catch (error) {
    next(error)
  }
}
