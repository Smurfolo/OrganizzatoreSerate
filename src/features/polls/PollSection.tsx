import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Chip, EmptyState, cx } from '@/components/ui'
import { useToast } from '@/components/toast'
import { POLL_KIND_LABEL } from '@/lib/labels'
import { errorMessage } from '@/lib/errors'
import { formatDateTime, formatRemaining } from '@/lib/dates'
import { eventKeys, type EventData, type PollOptionRow, type PollRow } from '@/features/event/api'
import { useCountdown } from '@/features/event/useCountdown'
import { metaChips, parseOptionMeta } from './meta'
import { computeResults, type PollResults } from './results'
import { useDeleteOwnOption } from './api'
import { useVoteDraft } from './draft'
import { ProposeForm } from './ProposeForm'

type Props = { data: EventData; poll: PollRow; code: string }

export function PollSection({ data, poll, code }: Props) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [proposing, setProposing] = useState<null | 'propose' | 'bring'>(null)

  const deadline = poll.deadline ?? data.event.voting_deadline
  const countdown = useCountdown(deadline, () => queryClient.invalidateQueries({ queryKey: eventKeys.byCode(code) }))
  const pollOpen = data.event.status === 'open' && !countdown.expired

  const results = computeResults(data, poll, pollOpen)
  const options = sortOptions(
    data.options.filter((o) => o.poll_id === poll.id),
    results,
    !pollOpen,
  )
  const draft = useVoteDraft()
  const remove = useDeleteOwnOption(code)
  const kind = POLL_KIND_LABEL[poll.kind]
  const isGamePoll = poll.kind === 'boardgame' || poll.kind === 'switch'
  const canPropose = pollOpen && poll.allow_guest_proposals

  const nameOf = (participantId: string | null) =>
    data.participants.find((p) => p.id === participantId)?.display_name ?? 'un ospite'

  function onVote(optionId: string) {
    if (optionId.startsWith('tmp-')) return // proposta non ancora salvata
    draft.toggle(poll, optionId)
  }

  function onDelete(option: PollOptionRow) {
    if (!window.confirm(`Eliminare "${option.label}"?`)) return
    draft.removeOption(option.id)
    remove.mutate(option.id, { onError: (err) => toast.error(errorMessage(err)) })
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-2xl font-bold">
          <span aria-hidden>{kind.emoji}</span> {poll.title}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {pollOpen ? (poll.mode === 'single' ? 'Scegli un\'opzione' : 'Scegli tutto ciò che ti va bene') : 'Votazione chiusa'}
          {pollOpen && poll.deadline && countdown.remainingMs !== null && (
            <span title={formatDateTime(poll.deadline)}> · chiude tra {formatRemaining(countdown.remainingMs)}</span>
          )}
        </p>
        {poll.info_note && <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">{poll.info_note}</p>}
      </div>

      <ResultsNote poll={poll} results={results} pollOpen={pollOpen} />

      {options.length === 0 ? (
        <EmptyState>Ancora nessuna opzione 👀</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {options.map((o) => (
            <OptionCard
              key={o.id}
              option={o}
              emoji={kind.emoji}
              results={results}
              mine={draft.isSelected(poll.id, o.id)}
              mode={poll.mode}
              pollOpen={pollOpen}
              byLine={
                o.brought_by
                  ? { text: `🎒 lo porta ${nameOf(o.brought_by)}`, accent: true }
                  : o.proposed_by
                    ? { text: `proposta da ${nameOf(o.proposed_by)}`, accent: false }
                    : null
              }
              canDelete={
                pollOpen &&
                o.proposed_by === data.me.id &&
                !o.id.startsWith('tmp-') &&
                !data.votes.some((v) => v.option_id === o.id && v.participant_id !== data.me.id)
              }
              onVote={() => onVote(o.id)}
              onDelete={() => onDelete(o)}
            />
          ))}
        </ul>
      )}

      {canPropose &&
        (proposing ? (
          <ProposeForm
            code={code}
            poll={poll}
            meId={data.me.id}
            bring={proposing === 'bring'}
            onClose={() => setProposing(null)}
            onCreated={(optionId) => {
              // La propria proposta parte già scelta (in multi si aggiunge, in single sostituisce)
              if (!draft.isSelected(poll.id, optionId)) draft.toggle(poll, optionId)
            }}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setProposing('propose')}>
              + Proponi
            </Button>
            {isGamePoll && (
              <Button variant="secondary" className="flex-1" onClick={() => setProposing('bring')}>
                🎒 Porto io un gioco
              </Button>
            )}
          </div>
        ))}
    </div>
  )
}

function ResultsNote({ poll, results, pollOpen }: { poll: PollRow; results: PollResults; pollOpen: boolean }) {
  if (results.canSeeResults) {
    return (
      <p className="text-sm text-muted">
        {results.voters === 0
          ? 'Nessuno ha ancora votato'
          : `${results.voters} ${results.voters === 1 ? 'persona ha' : 'persone hanno'} votato`}
      </p>
    )
  }
  if (!pollOpen) return null
  return (
    <p className="text-sm text-muted">
      {poll.visibility === 'after_vote'
        ? '🙈 Salva le tue scelte per vedere i risultati'
        : '🙈 I risultati si vedono a votazione chiusa'}
    </p>
  )
}

type OptionCardProps = {
  option: PollOptionRow
  emoji: string
  results: PollResults
  /** scelta nella bozza dell'ospite (salvata o no) */
  mine: boolean
  mode: PollRow['mode']
  pollOpen: boolean
  byLine: { text: string; accent: boolean } | null
  canDelete: boolean
  onVote: () => void
  onDelete: () => void
}

function OptionCard({ option, emoji, results, mine, mode, pollOpen, byLine, canDelete, onVote, onDelete }: OptionCardProps) {
  const chips = metaChips(parseOptionMeta(option.metadata))
  const count = results.counts.get(option.id) ?? 0
  const winner = results.winners.has(option.id)
  // Barre: in single % sui votanti = % sui voti; in multi % dei votanti a cui va bene
  const pct = results.voters > 0 ? Math.round((count / results.voters) * 100) : 0
  const notes = parseOptionMeta(option.metadata).notes

  return (
    <li
      className={cx(
        'overflow-hidden rounded-2xl border bg-surface transition',
        winner ? 'border-accent shadow-[0_0_0_1px_var(--color-accent)]' : mine ? 'border-brand/60' : 'border-line',
      )}
    >
      <div className="flex gap-3 p-3">
        {option.image_url ? (
          <img src={option.image_url} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl bg-surface-2 object-cover" />
        ) : (
          <div aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-3xl">
            {emoji}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {winner && <span aria-label="Vincitore">🏆 </span>}
            {option.label}
          </p>
          {chips.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <Chip key={c}>{c}</Chip>
              ))}
            </div>
          )}
          {notes && <p className="mt-1.5 text-sm text-muted">{notes}</p>}
          {byLine && <p className={cx('mt-1.5 text-xs', byLine.accent ? 'text-accent' : 'text-muted')}>{byLine.text}</p>}
        </div>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="-mt-1 -mr-1 h-11 w-11 shrink-0 rounded-xl text-muted hover:bg-surface-2 hover:text-danger"
            aria-label={`Elimina la tua proposta ${option.label}`}
          >
            🗑️
          </button>
        )}
      </div>

      {results.canSeeResults && (
        <div className="px-3 pb-3">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              {count} {count === 1 ? 'voto' : 'voti'}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div
              className={cx('h-full rounded-full transition-all duration-500', winner ? 'bg-accent' : 'bg-brand')}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {pollOpen ? (
        <button
          type="button"
          onClick={onVote}
          aria-pressed={mine}
          className={cx(
            'min-h-12 w-full border-t px-4 font-semibold transition',
            mine ? 'border-brand/40 bg-brand text-brand-ink' : 'border-line bg-surface-2 text-ink hover:bg-line/60',
          )}
        >
          {mine
            ? mode === 'single'
              ? '✓ La mia scelta'
              : '✓ Mi va bene'
            : mode === 'single'
              ? 'Scelgo questa'
              : 'Mi va bene'}
        </button>
      ) : (
        mine && <p className="border-t border-line px-4 py-2 text-center text-sm text-muted">✓ Hai votato questa</p>
      )}
    </li>
  )
}

/** A votazione chiusa i vincitori vanno in cima, poi per voti; da aperta l'ordine resta stabile. */
function sortOptions(options: PollOptionRow[], results: PollResults, closed: boolean): PollOptionRow[] {
  if (!closed || !results.canSeeResults) return options
  return [...options].sort((a, b) => (results.counts.get(b.id) ?? 0) - (results.counts.get(a.id) ?? 0))
}
