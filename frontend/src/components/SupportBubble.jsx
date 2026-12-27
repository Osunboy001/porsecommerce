import { Link, useLocation } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'

export default function SupportBubble() {
  const { pathname } = useLocation()
  if (pathname === '/support') return null

  return (
    <div className="group fixed bottom-6 right-6 z-40 flex items-center gap-3">
      <span className="pointer-events-none hidden rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-white shadow-lift sm:block sm:opacity-0 sm:transition sm:duration-200 sm:group-hover:opacity-100">
        Ask porse AI
      </span>
      <Link
        to="/support"
        aria-label="Open AI Support chat"
        title="Ask porse AI"
        className="support-bubble grid h-16 w-16 place-items-center rounded-full bg-purple-600 text-white shadow-lift transition-colors duration-200 hover:bg-purple-700 active:scale-95"
      >
        <MessageCircle size={28} strokeWidth={2.2} />
      </Link>
    </div>
  )
}
