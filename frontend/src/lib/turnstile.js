const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''

// Loads the Turnstile script once per page.
export function loadTurnstile() {
  if (!TURNSTILE_SITE_KEY) return Promise.resolve(null)
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (!window.__porseTurnstilePromise) {
    window.__porseTurnstilePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_URL
      script.async = true
      script.defer = true
      script.onload = () => resolve(window.turnstile ?? null)
      script.onerror = () => reject(new Error('Could not load human verification'))
      document.head.appendChild(script)
    })
  }
  return window.__porseTurnstilePromise
}
