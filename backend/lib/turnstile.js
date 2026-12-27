import { env } from '../config/env.js'
import { httpError } from './http-error.js'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export function isTurnstileConfigured() {
  return Boolean(env.turnstileSecretKey)
}

// Cloudflare requires server-side validation; the browser widget alone can be bypassed.
export async function verifyTurnstileToken(token, remoteip) {
  if (!isTurnstileConfigured()) return

  if (typeof token !== 'string' || !token.trim()) {
    throw httpError(400, 'Please complete the "Verify you are human" check.')
  }

  let response
  try {
    response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: env.turnstileSecretKey,
        response: token,
        ...(remoteip ? { remoteip } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw httpError(502, 'Could not verify the human check right now. Please try again.')
  }

  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.success) {
    throw httpError(400, 'Human verification failed. Please try the check again.')
  }
}
