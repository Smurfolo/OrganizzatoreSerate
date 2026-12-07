import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth'
import { cx } from '@/components/ui'

const NAV = [
  { to: '/admin', label: 'Serate', emoji: '🗓️', end: true },
  { to: '/admin/catalog', label: 'Catalogo', emoji: '📚', end: false },
  { to: '/admin/history', label: 'Storico', emoji: '🏆', end: false },
]

export function AdminLayout() {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <header className="flex items-center justify-between px-5 pt-5 pb-3">
        <span className="font-display text-xl font-bold">
          Serata <span className="text-sm font-normal text-muted">admin</span>
        </span>
        <button
          type="button"
          className="min-h-11 px-2 text-sm text-muted hover:text-ink"
          onClick={async () => {
            await signOut()
            navigate('/admin/login', { replace: true })
          }}
        >
          Esci
        </button>
      </header>

      <main className="flex-1 px-5 pb-24">
        <Outlet />
      </main>

      {/* Barra di navigazione in basso: comoda col pollice */}
      <nav
        aria-label="Navigazione admin"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <ul className="mx-auto flex max-w-3xl">
          {NAV.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs',
                    isActive ? 'text-brand' : 'text-muted',
                  )
                }
              >
                <span aria-hidden className="text-lg">
                  {item.emoji}
                </span>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
