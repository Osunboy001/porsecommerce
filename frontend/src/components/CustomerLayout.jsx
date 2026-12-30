import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Grid3X3, Heart, LayoutDashboard, LogOut, Mail, Menu, Package, ShoppingBag, Star, Store, UserRound, X } from 'lucide-react'
import CurrencySelect from './CurrencySelect'
import ThemeToggle from './ThemeToggle'
import { clearCustomerToken, customerFetch, getCustomerToken } from '../lib/customer-api'

const navItems = [
  { to: '/account', label: 'Market', icon: Store, end: true },
  { to: '/account/categories', label: 'Categories', icon: Grid3X3 },
  { to: '/account/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/account/orders', label: 'My Orders', icon: Package },
  { to: '/account/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/account/reviews', label: 'My Reviews', icon: Star },
  { to: '/account/profile', label: 'Profile', icon: UserRound },
]

export default function CustomerLayout({ cartCount = 0, onBagClick }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [customer, setCustomer] = useState(null)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState('')

  useEffect(() => { setOpen(false) }, [location.pathname])

  useEffect(() => {
    if (!getCustomerToken()) { navigate('/login', { replace: true }); return }
    let cancelled = false
    customerFetch('/me')
      .then((d) => { if (!cancelled) setCustomer(d.customer) })
      .catch(() => { if (!cancelled) { clearCustomerToken(); navigate('/login', { replace: true }) } })
    return () => { cancelled = true }
  }, [navigate])

  function logout() {
    clearCustomerToken()
    navigate('/login', { replace: true })
  }

  async function resendVerification() {
    setResending(true)
    setResendMessage('')
    try {
      await customerFetch('/verify-email/resend', { method: 'POST' })
      setResendMessage('Verification email sent. Check your inbox.')
    } catch (err) {
      setResendMessage(err.message || 'Could not send the email. Try again later.')
    } finally {
      setResending(false)
    }
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-purple-600 text-white' : 'text-muted hover:bg-purple-50 hover:text-ink'}`

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-canvas/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-4 sm:px-8">
          <button onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-purple-50 lg:hidden" aria-label="Open menu">
            <Menu size={20} />
          </button>
          <Link to="/account" className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600 font-display text-lg font-extrabold text-white">p</span>
            <span className="font-display text-[17px] font-extrabold tracking-tight text-ink">porse<span className="text-purple-600">commerce</span></span>
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:block">Hi, {customer?.firstName || customer?.name || 'Customer'}</span>
            <CurrencySelect />
            <ThemeToggle />
            <button onClick={onBagClick} className="relative grid h-10 w-10 place-items-center rounded-full bg-ink text-white hover:bg-purple-600" aria-label="Bag">
              <ShoppingBag size={17} />
              {cartCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-ember-500 px-1 text-[10px] font-bold text-white">{cartCount}</span>}
            </button>
            <button onClick={logout} className="btn-ghost py-2 text-xs"><LogOut size={14} /> <span className="hidden sm:inline">Sign out</span></button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-5 py-6 sm:px-8">
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav className="sticky top-24 rounded-3xl border border-black/[0.06] bg-white p-3 shadow-soft">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                <Icon size={17} /> {label}
              </NavLink>
            ))}
            <button onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50">
              <LogOut size={17} /> Sign out
            </button>
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          {customer && customer.emailVerified === false && (
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Mail size={18} className="mt-0.5 shrink-0 text-amber-700" />
                  <div>
                    <p className="text-sm font-semibold text-amber-900">Please verify your email address</p>
                    <p className="mt-0.5 text-xs text-amber-800">
                      We sent a 6-digit code to {customer.email}. Sign in again to enter it.
                    </p>
                    {resendMessage && <p className="mt-1 text-xs font-medium text-amber-900">{resendMessage}</p>}
                  </div>
                </div>
                <button
                  onClick={resendVerification}
                  disabled={resending}
                  className="rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  {resending ? 'Sending…' : 'Resend code'}
                </button>
              </div>
            </div>
          )}
          <Outlet context={{ customer, setCustomer }} />
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <nav className="absolute left-0 top-0 h-full w-72 bg-white p-4 shadow-lift">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display font-bold text-ink">My Account</span>
              <button onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-purple-50"><X size={18} /></button>
            </div>
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                <Icon size={17} /> {label}
              </NavLink>
            ))}
            <button onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50">
              <LogOut size={17} /> Sign out
            </button>
          </nav>
        </div>
      )}
    </div>
  )
}
