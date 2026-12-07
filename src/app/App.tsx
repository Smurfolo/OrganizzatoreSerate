import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { Providers } from './providers'
import { GuestSession } from './guards'
import { supabaseConfigured } from '@/lib/supabase'
import { HomePage } from '@/features/event/HomePage'
import { EventPage } from '@/features/event/EventPage'
import { ErrorBox, FullPageSpinner } from '@/components/ui'

const AdminRoutes = lazy(() => import('@/features/admin/AdminRoutes'))

export function App() {
  if (!supabaseConfigured) {
    return (
      <main className="mx-auto max-w-md p-6">
        <ErrorBox>
          Configurazione mancante: copia <code>.env.example</code> in <code>.env</code> e inserisci URL e anon key di
          Supabase, poi riavvia <code>npm run dev</code>.
        </ErrorBox>
      </main>
    )
  }

  return (
    <Providers>
      <HashRouter>
        <Suspense fallback={<FullPageSpinner />}>
          <Routes>
            {/* Ospite: sessione anonima creata al primo accesso */}
            <Route element={<GuestSession />}>
              <Route index element={<HomePage />} />
              <Route path="e/:code" element={<EventPage />} />
            </Route>

            {/* Admin (login, guard e pagine in AdminRoutes) */}
            <Route path="admin/*" element={<AdminRoutes />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    </Providers>
  )
}
