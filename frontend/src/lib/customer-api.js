const TOKEN_KEY = 'porse_customer_token'

export function getCustomerToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setCustomerToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearCustomerToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export async function customerFetch(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getCustomerToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`/api/customers${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const data = await response.json().catch(() => ({}))
  if (response.status === 401 && !path.startsWith('/login') && !path.startsWith('/register')) {
    clearCustomerToken()
  }
  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed (${response.status})`)
    error.status = response.status
    error.data = data
    throw error
  }
  return data
}
