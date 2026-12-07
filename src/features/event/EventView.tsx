import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Card, Chip, cx } from '@/components/ui'
import { CONTRIBUTIONS_SECTION, POLL_KIND_LABEL } from '@/lib/labels'
import { formatDateTime, formatRemaining } from '@/lib/dates'
import { orderSections } from '@/lib/sections'
import { eventKeys, type EventData } from './api'
import { useCountdown } from './useCountdown'
import { useEventRealtime } from './useEventRealtime'
import { JoinForm } from './JoinForm'
import { SaveChoicesBar } from './SaveChoices'
import { VoteDraftProvider } from '@/features/polls/draft'
import { PollSection } from '@/features/polls/PollSection'
import { ContributionsSection } from '@/features/contributions/ContributionsSection'

export function EventView({ data, code }: { data: EventData; code: string }) {
  const { event, me } = data
  const queryClient = useQueryClient()
  const [editingProfile, setEditingProfile] = useState(false)

  const countdown = useCountdown(event.voting_deadline, () => {
    // Alla scadenza: refetch e UI in sola lettura senza ricaricare (SPEC §4.3)
    queryClient.invalidateQueries({ queryKey: eventKeys.byCode(code) })
  })
  const eventOpen = event.status === 'open' && !countdown.expired

  const sections = useMemo(
    () => orderSections(event.section_order, data.polls, event.contributions_enabled),
    [event.section_order, event.contributions_enabled, data.polls],
  )
  useEventRealtime(
    code,
    event.id,
    data.polls.map((p) => p.id),
  )

  return (
    <VoteDraftProvider data={data}>
    <div className={cx('mx-auto min-h-dvh max-w-2xl', eventOpen ? 'pb-32' : 'pb-16')}>
      <header className="px-5 pt-6 pb-4">
        <Link to="/" className="text-sm text-muted">
          ← Home
        </Link>
        <h1 className="mt-3 font-display text-3xl leading-tight font-bold">{event.title}</h1>
        {event.date_label && <p className="mt-1 text-lg text-accent">{event.date_label}</p>}
        {event.description && <p className="mt-2 text-muted">{event.description}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <DeadlineChip status={event.status} deadline={event.voting_deadline} remainingMs={countdown.remainingMs} />
          <button
            type="button"
            onClick={() => setEditingProfile(true)}
            disabled={!eventOpen}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-surface px-3 text-sm disabled:opacity-70"
            aria-label="Modifica nome e accompagnatori"
          >
            Sei: <strong>{me.display_name}</strong>
            {me.plus_ones > 0 && <span className="text-muted">(+{me.plus_ones})</span>}
            {eventOpen && <span aria-hidden>✏️</span>}
          </button>
        </div>
      </header>

      {editingProfile && (
        <div className="px-5 pb-4">
          <Card>
            <h2 className="mb-4 font-semibold">I tuoi dati</h2>
            <JoinForm
              code={code}
              submitLabel="Salva"
              initial={{ name: me.display_name, plusOnes: me.plus_ones, plusOneNames: me.plus_one_names }}
              onDone={() => setEditingProfile(false)}
              onCancel={() => setEditingProfile(false)}
            />
          </Card>
        </div>
      )}

      {sections.length > 1 && (
        <nav
          aria-label="Sezioni della serata"
          className="sticky top-0 z-10 -mb-px flex gap-2 overflow-x-auto border-b border-line bg-bg/90 px-5 py-3 backdrop-blur"
        >
          {sections.map((s) => {
            const meta = s.kind === 'contributions' ? CONTRIBUTIONS_SECTION : POLL_KIND_LABEL[s.poll.kind]
            const label = s.kind === 'contributions' ? meta.label : s.poll.title
            return (
              <a
                key={s.key}
                href={`#section-${s.key}`}
                onClick={(e) => {
                  // HashRouter usa già il frammento: scroll manuale
                  e.preventDefault()
                  document.getElementById(`section-${s.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className="shrink-0 rounded-full bg-surface-2 px-3 py-2 text-sm whitespace-nowrap"
              >
                <span aria-hidden>{meta.emoji}</span> {label}
              </a>
            )
          })}
        </nav>
      )}

      <div className="flex flex-col gap-8 px-5 pt-6">
        {sections.map((s) => (
          <section key={s.key} id={`section-${s.key}`} className="scroll-mt-20">
            {s.kind === 'contributions' ? (
              <ContributionsSection data={data} code={code} eventOpen={eventOpen} />
            ) : (
              <PollSection data={data} poll={s.poll} code={code} />
            )}
          </section>
        ))}
        {sections.length === 0 && <p className="text-center text-muted">L'organizzatore non ha ancora preparato nulla.</p>}
      </div>

      {!eventOpen && (
        <p className="mx-5 mt-8 rounded-xl bg-surface-2 px-4 py-3 text-center text-sm text-muted">
          Votazioni chiuse: la serata è in sola lettura.
        </p>
      )}

      <div className="mt-10 px-5">
        <Button variant="ghost" block onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          ↑ Torna su
        </Button>
      </div>

      {eventOpen && <SaveChoicesBar data={data} code={code} />}
    </div>
    </VoteDraftProvider>
  )
}

function DeadlineChip({
  status,
  deadline,
  remainingMs,
}: {
  status: EventData['event']['status']
  deadline: string | null
  remainingMs: number | null
}) {
  if (status !== 'open' || remainingMs === 0) {
    return <Chip className="bg-danger/15 text-danger">🔒 Votazioni chiuse</Chip>
  }
  if (!deadline || remainingMs === null) return <Chip>🗳️ Votazioni aperte</Chip>
  const urgent = remainingMs < 3_600_000
  return (
    <Chip className={cx(urgent && 'bg-accent/20 text-accent')}>
      <span aria-hidden>⏳</span>
      <span title={formatDateTime(deadline)}>Chiude tra {formatRemaining(remainingMs)}</span>
    </Chip>
  )
}
