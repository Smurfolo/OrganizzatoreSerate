import { Link, useNavigate } from 'react-router'
import { Card, ErrorBox } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { useCreateEvent } from './api'
import { EventInfoForm } from './EventInfoForm'

export function NewEventPage() {
  const navigate = useNavigate()
  const create = useCreateEvent()

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin" className="text-sm text-muted">
        ← Serate
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold">Nuova serata</h1>
        <p className="mt-1 text-muted">Parti dalle info: sezioni, opzioni e "chi porta cosa" li aggiungi subito dopo.</p>
      </div>
      <Card>
        <EventInfoForm
          submitLabel="Crea bozza"
          loading={create.isPending}
          onSubmit={(values) => create.mutate(values, { onSuccess: (ev) => navigate(`/admin/events/${ev.id}`, { replace: true }) })}
        />
      </Card>
      {create.isError && <ErrorBox>{errorMessage(create.error)}</ErrorBox>}
    </div>
  )
}
