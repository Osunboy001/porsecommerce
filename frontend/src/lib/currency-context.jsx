import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { CURRENCIES, formatCurrency, getActiveCurrency, getCurrencyConfig, setActiveCurrency } from './currency'

const STORAGE_KEY = 'porsecommerce-currency'

function readStoredCurrency() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return saved && CURRENCIES[saved] ? saved : 'USD'
  } catch {
    return 'USD'
  }
}

const CurrencyContext = createContext(null)

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(readStoredCurrency)

  // Set before children render so helpers reading getActiveCurrency() see the new value immediately.
  setActiveCurrency(currency)

  useEffect(() => {
    setActiveCurrency(currency)
    try {
      window.localStorage.setItem(STORAGE_KEY, currency)
    } catch {
      // Ignore storage restrictions (e.g. private browsing).
    }
  }, [currency])

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      rate: getCurrencyConfig(currency).rate,
      formatPrice: (amount) => formatCurrency(amount, currency),
    }),
    [currency],
  )

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useCurrency() {
  return (
    useContext(CurrencyContext) ?? {
      currency: getActiveCurrency(),
      setCurrency: setActiveCurrency,
      rate: getCurrencyConfig(getActiveCurrency()).rate,
      formatPrice: (amount) => formatCurrency(amount),
    }
  )
}
