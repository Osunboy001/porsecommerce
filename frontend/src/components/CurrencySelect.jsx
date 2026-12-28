import { ChevronDown } from 'lucide-react'
import { CURRENCIES } from '../lib/currency'
import { useCurrency } from '../lib/currency-context'

export default function CurrencySelect({ className = '' }) {
  const { currency, setCurrency } = useCurrency()

  return (
    <label className={`relative inline-flex items-center ${className}`}>
      <span className="sr-only">Display currency</span>
      <select
        aria-label="Display currency"
        value={currency}
        onChange={(event) => setCurrency(event.target.value)}
        className="h-10 cursor-pointer appearance-none rounded-full border border-black/[0.08] bg-white pl-3.5 pr-8 text-xs font-semibold text-ink transition hover:border-purple-300 focus:border-purple-300 focus:outline-none focus:ring-4 focus:ring-purple-100"
      >
        {Object.values(CURRENCIES).map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 text-muted" />
    </label>
  )
}
