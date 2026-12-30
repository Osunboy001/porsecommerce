import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../lib/theme-context'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white text-ink transition hover:border-purple-300 focus:border-purple-300 focus:outline-none focus:ring-4 focus:ring-purple-100"
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
