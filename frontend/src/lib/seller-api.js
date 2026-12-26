const TOKEN_KEY = 'porse_seller_token'

export function getSellerToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setSellerToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearSellerToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export async function sellerFetch(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getSellerToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`/api/sellers${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const data = await response.json().catch(() => ({}))
  if (response.status === 401 && !path.startsWith('/login')) clearSellerToken()
  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed (${response.status})`)
    error.status = response.status
    error.data = data
    throw error
  }
  return data
}

export function getSellerStore(slug) {
  return sellerFetch(`/${encodeURIComponent(slug)}`)
}
