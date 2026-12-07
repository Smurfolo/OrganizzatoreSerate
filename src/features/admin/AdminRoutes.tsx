import { Route, Routes } from 'react-router'
import { RequireAdmin } from '@/app/guards'
import { AdminLoginPage } from './AdminLoginPage'
import { AdminLayout } from './AdminLayout'
import { DashboardPage } from './DashboardPage'
import { ComingSoon } from './ComingSoon'
import { NewEventPage } from './editor/NewEventPage'
import { EventEditorPage } from './editor/EventEditorPage'
import { CatalogPage } from '@/features/catalog/CatalogPage'
import { CatalogItemPage } from '@/features/catalog/CatalogItemPage'

/** Area admin, caricata a parte (lazy) per non appesantire il bundle degli ospiti. */
export default function AdminRoutes() {
  return (
    <Routes>
      <Route path="login" element={<AdminLoginPage />} />
      <Route element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="events/new" element={<NewEventPage />} />
          <Route path="events/:id" element={<EventEditorPage />} />
          <Route path="events/:id/monitor" element={<ComingSoon title="Monitor serata" milestone={9} />} />
          <Route path="events/:id/poster" element={<ComingSoon title="Locandina" milestone={8} />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="catalog/new" element={<CatalogItemPage />} />
          <Route path="catalog/:id" element={<CatalogItemPage />} />
          <Route path="history" element={<ComingSoon title="Storico" milestone={9} />} />
        </Route>
      </Route>
    </Routes>
  )
}
