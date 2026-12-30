const API_BASE = '/api/payments'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data?.error ?? `Request failed (${response.status})`)
  return data
}

export function initializePayment({ customer, items, currency, idempotencyKey }) {
  return request('/initialize', {
    method: 'POST',
    body: JSON.stringify({
      currency,
      customer,
      items: items.map(({ slug, quantity }) => ({ slug, quantity })),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    }),
  })
}

export function verifyPayment(txRef) {
  return request(`/verify/${encodeURIComponent(txRef)}`)
}
