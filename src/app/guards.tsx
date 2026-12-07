import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth, useIsAdmin } from './auth'
import { ErrorBox, FullPageSpinner } from '@/components/ui'
import { errorMessage } from '@/lib/errors'

/** Rotte ospite: garantisce una sessione (anonima se serve) prima di renderizzare. */
export function GuestSession() {
  const { user, loading, ensureSession } = useAuth()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loading || user) return
    ensureSession().catch((err) => setError(errorMessage(err, 'Impossibile avviare la sessione ospite.')))
  }, [loading, user, ensureSession])

  if (error) {
    return (
      <main className="mx-auto max-w-md p-6">
        <ErrorBox>{error}</ErrorBox>
      </main>
    )
  }
  if (loading || !user) return <FullPageSpinner />
  return <Outlet />
}

/** Rotte admin: protezione lato client. La protezione vera è la RLS (is_admin()). */
export function RequireAdmin() {
  const { user, loading: authLoading } = useAuth()
  const { isAdmin, loading } = useIsAdmin()
  const location = useLocation()

  if (authLoading || loading) return <FullPageSpinner />
  if (!user || user.is_anonymous || !isAdmin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname, denied: !!user && !user.is_anonymous }} />
  }
  return <Outlet />
}
