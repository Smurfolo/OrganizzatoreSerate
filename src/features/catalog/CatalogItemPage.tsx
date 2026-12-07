import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Button, Card, ErrorBox, FullPageSpinner } from '@/components/ui'
import { useToast } from '@/components/toast'
import { errorMessage } from '@/lib/errors'
import { useCatalogItem, useDeleteCatalogItem } from './api'
import { CatalogItemForm } from './CatalogItemForm'
import { CATALOG_KINDS, type CatalogKind } from './schemas'

export function CatalogItemPage() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const isNew = !id
  const item = useCatalogItem(id)
  const del = useDeleteCatalogItem()

  const kindParam = search.get('kind') as CatalogKind | null
  const defaultKind = kindParam && CATALOG_KINDS.includes(kindParam) ? kindParam : undefined

  if (!isNew && item.isPending) return <FullPageSpinner />
  if (!isNew && item.isError) return <ErrorBox>{errorMessage(item.error)}</ErrorBox>

  function onDelete() {
    if (!item.data) return
    if (!window.confirm(`Eliminare definitivamente "${item.data.name}"? Le serate che lo usano mantengono l'opzione.`)) return
    del.mutate(item.data.id, {
      onSuccess: () => {
        toast.info('Eliminato dal catalogo')
        navigate('/admin/catalog', { replace: true })
      },
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin/catalog" className="text-sm text-muted">
        ← Catalogo
      </Link>
      <h1 className="font-display text-2xl font-bold">{isNew ? 'Nuovo elemento' : item.data?.name}</h1>
      <Card>
        <CatalogItemForm
          key={item.data?.id ?? 'new'}
          item={item.data}
          defaultKind={defaultKind}
          onSaved={() => {
            toast.info('Salvato')
            navigate('/admin/catalog')
          }}
          onCancel={() => navigate('/admin/catalog')}
        />
      </Card>
      {!isNew && (
        <Button variant="danger" onClick={onDelete} loading={del.isPending}>
          Elimina definitivamente
        </Button>
      )}
    </div>
  )
}
