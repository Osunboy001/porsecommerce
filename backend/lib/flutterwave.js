import https from 'node:https'
import { env } from '../config/env.js'
import { httpError } from './http-error.js'

const FLW_HOST = 'api.flutterwave.com'
const REQUEST_TIMEOUT_MS = 15_000

const agent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 5,
})

function flutterwaveRequest({ method, path, body }) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body)
    const headers = { Authorization: `Bearer ${env.flutterwaveSecretKey}`, Accept: 'application/json' }
    if (payload) {
      headers['Content-Type'] = 'application/json'
      headers['Content-Length'] = Buffer.byteLength(payload)
    }

    const request = https.request(
      { host: FLW_HOST, port: 443, path, method, agent, headers },
      (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk) => {
          text += chunk
        })
        response.on('end', () => {
          try {
            resolve({ status: response.statusCode ?? 0, data: text ? JSON.parse(text) : {} })
          } catch {
            resolve({ status: response.statusCode ?? 0, data: {} })
          }
        })
      },
    )

    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error(`Flutterwave API timed out after ${REQUEST_TIMEOUT_MS}ms`))
    })
    request.on('error', reject)

    if (payload) request.write(payload)
    request.end()
  })
}

export function isFlutterwaveConfigured() {
  return Boolean(env.flutterwaveSecretKey)
}

export async function initializePayment(payload) {
  if (!isFlutterwaveConfigured()) {
    throw httpError(503, 'Flutterwave payments are not configured yet. Please try again later.')
  }

  let response
  try {
    response = await flutterwaveRequest({ method: 'POST', path: '/v3/payments', body: payload })
  } catch {
    throw httpError(502, 'Could not reach Flutterwave right now. Please try again.')
  }

  if (response.status >= 200 && response.status < 300 && response.data?.status === 'success' && response.data?.data?.link) {
    return response.data.data
  }

  throw httpError(502, response.data?.message ?? `Flutterwave could not start the payment (${response.status}).`)
}

export async function verifyTransactionByReference(txRef) {
  const path = `/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`
  let response
  try {
    response = await flutterwaveRequest({ method: 'GET', path })
  } catch {
    throw httpError(502, 'Could not reach Flutterwave right now. Please try again.')
  }

  if (response.status >= 200 && response.status < 300 && response.data?.status === 'success' && response.data?.data) {
    return response.data.data
  }

  throw httpError(502, response.data?.message ?? `Flutterwave could not verify the payment (${response.status}).`)
}
