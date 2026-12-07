import { Link, useParams } from 'react-router'
import { Card, ErrorBox, FullPageSpinner } from '@/components/ui'
import { useToast } from '@/components/toast'
import { errorMessage } from '@/lib/errors'
import { useAdminEvent, useUpdateEvent } from './api'
import { EventInfoForm } from './EventInfoForm'
import { PublishCard } from './PublishCard'
import { SectionsEditor } from './SectionsEditor'

export function EventEditorPage() {
  const { id = '' } = useParams()
  const query = useAdminEvent(id)

  if (query.isPending) return <FullPageSpinner />
  if (query.isError) return <ErrorBox>{errorMessage(query.error)}</ErrorBox>
  return <Editor data={query.data} />
}

function Editor({ data }: { data: NonNullable<ReturnType<typeof useAdminEvent>['data']> }) {
  const toast = useToast()
  const update = useUpdateEvent(data.event.id)

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin" className="text-sm text-muted">
        ← Serate
      </Link>
      <h1 className="font-display text-2xl font-bold">{data.event.title}</h1>

      <PublishCard event={data.event} pollCount={data.polls.length} />

      <Card>
        <h2 className="mb-4 font-semibold">Info</h2>
        <EventInfoForm
          key={data.event.id}
          event={data.event}
          submitLabel="Salva info"
          loading={update.isPending}
          onSubmit={(values) =>
            update.mutate(values, { onSuccess: () => toast.info('Info salvate'), onError: (err) => toast.error(errorMessage(err)) })
          }
        />
      </Card>

      <SectionsEditor data={data} />
    </div>
  )
}
