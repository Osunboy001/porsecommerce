// Base prices in the database are stored in USD. This module converts them for display.
const DEFAULT_NGN_PER_USD = 1500

export const CURRENCIES = {
  USD: { code: 'USD', label: 'USD ($)', locale: 'en-US', rate: 1 },
  NGN: { code: 'NGN', label: 'NGN (₦)', locale: 'en-NG', rate: readNgnRate() },
}

function readNgnRate() {
  const configured = Number(import.meta.env.VITE_NGN_PER_USD)
  return Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_NGN_PER_USD
}

export function getCurrencyConfig(code) {
  return CURRENCIES[code] ?? CURRENCIES.USD
}

// Kept in sync by CurrencyProvider so plain helpers like formatPrice() stay reactive.
let activeCurrency = 'USD'

export function getActiveCurrency() {
  return activeCurrency
}

export function setActiveCurrency(code) {
  activeCurrency = CURRENCIES[code] ? code : 'USD'
}

export function convertFromUsd(amount, code = activeCurrency) {
  const value = Number(amount)
  if (!Number.isFinite(value)) return 0
  return value * getCurrencyConfig(code).rate
}

export function formatCurrency(amount, code = activeCurrency) {
  const { locale, code:currency } = getCurrencyConfig(code)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(convertFromUsd(amount, code))
}
