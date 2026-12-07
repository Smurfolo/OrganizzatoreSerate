import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState, ErrorBox, Spinner } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { allTags, EMPTY_FILTERS, filterCatalog, useCatalog, type CatalogFilters } from './api'
import { CATALOG_KINDS } from './schemas'
import { CatalogFilterBar } from './CatalogFilterBar'
import { CatalogCard } from './CatalogCard'

export function CatalogPage() {
  const catalog = useCatalog()
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS)
  const items = useMemo(() => filterCatalog(catalog.data ?? [], filters), [catalog.data, filters])
  const tags = useMemo(() => allTags(catalog.data ?? []), [catalog.data])
  const newKind = filters.kinds !== 'all' && filters.kinds.length === 1 ? `?kind=${filters.kinds[0]}` : ''

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Catalogo</h1>
        <Link
          to={`/admin/catalog/new${newKind}`}
          className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-brand-ink"
        >
          + Aggiungi
        </Link>
      </div>

      <CatalogFilterBar filters={filters} onChange={setFilters} kinds={CATALOG_KINDS} tags={tags} showArchivedToggle showSort />

      {catalog.isPending && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {catalog.isError && <ErrorBox>{errorMessage(catalog.error)}</ErrorBox>}

      {catalog.data &&
        (items.length === 0 ? (
          <EmptyState>{catalog.data.length === 0 ? 'Il catalogo è vuoto: aggiungi il primo gioco!' : 'Nessun risultato con questi filtri.'}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2" aria-label={`${items.length} elementi`}>
            {items.map((item) => (
              <li key={item.id}>
                <Link to={`/admin/catalog/${item.id}`} className="block rounded-2xl hover:ring-1 hover:ring-accent">
                  <CatalogCard item={item} dimmed={!item.is_active} action={<span className="px-2 text-muted">›</span>} />
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </div>
  )
}
