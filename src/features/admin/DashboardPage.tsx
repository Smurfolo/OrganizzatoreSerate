import { Link } from 'react-router'
import { Card, Chip, EmptyState, ErrorBox, Spinner } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { formatRemaining } from '@/lib/dates'
import { STATUS_LABEL } from '@/lib/labels'
import { useCountdown } from '@/features/event/useCountdown'
import type { Enums } from '@/lib/database.types'
import { useAdminEvents, type AdminEvent } from './api'

const GROUPS: { status: Enums<'event_status'>; title: string }[] = [
  { status: 'open', title: 'Aperte' },
  { status: 'draft', title: 'Bozze' },
  { status: 'closed', title: 'Chiuse' },
]

export function DashboardPage() {
  const events = useAdminEvents()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Le tue serate</h1>
        <Link
          to="/admin/events/new"
          className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-semibold text-brand-ink"
        >
          + Nuova serata
        </Link>
      </div>

      {events.isPending && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {events.isError && <ErrorBox>{errorMessage(events.error)}</ErrorBox>}

      {events.data && (
        <>
          {GROUPS.map((g) => {
            const list = events.data.filter((e) => e.status === g.status)
            return (
              <section key={g.status} aria-labelledby={`group-${g.status}`} className="flex flex-col gap-3">
                <h2 id={`group-${g.status}`} className="text-sm font-semibold tracking-wide text-muted uppercase">
                  {g.title} <span className="font-normal">({list.length})</span>
                </h2>
                {list.length === 0 ? (
                  <EmptyState>Nessuna serata</EmptyState>
                ) : (
                  list.map((e) => <EventRow key={e.id} event={e} />)
                )}
              </section>
            )
          })}
          <Link to="/admin/history" className="text-center text-sm text-muted underline underline-offset-4">
            Archivio: {events.data.filter((e) => e.status === 'archived').length} serate →
          </Link>
        </>
      )}
    </div>
  )
}

function EventRow({ event }: { event: AdminEvent }) {
  const { remainingMs } = useCountdown(event.status === 'open' ? event.voting_deadline : null)
  // Il monitor dedicato non esiste ancora (milestone 9): per ora sempre all'editor
  const target = `/admin/events/${event.id}`

  return (
    <Link to={target} className="block">
      <Card className="transition hover:border-accent">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{event.title}</p>
            {event.date_label && <p className="text-sm text-muted">{event.date_label}</p>}
          </div>
          <span className="shrink-0 rounded-lg bg-surface-2 px-2 py-1 font-mono text-sm tracking-widest">{event.code}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip>{STATUS_LABEL[event.status]}</Chip>
          {remainingMs !== null && <Chip>{remainingMs > 0 ? `⏳ ${formatRemaining(remainingMs)}` : '🔒 scaduta'}</Chip>}
          <Chip>
            👥 {event.people_count} {event.people_count !== event.participants_count && `(${event.participants_count} iscritti)`}
          </Chip>
          <Chip>🗳️ {event.votes_count} voti</Chip>
        </div>
      </Card>
    </Link>
  )
}
