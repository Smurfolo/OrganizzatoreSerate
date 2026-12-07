import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, cx } from '@/components/ui'
import { CATEGORY_LABEL, CONTRIBUTIONS_SECTION, POLL_KIND_LABEL } from '@/lib/labels'
import { errorMessage } from '@/lib/errors'
import { formatDateTime } from '@/lib/dates'
import { orderSections } from '@/lib/sections'
import { useVoteDraft } from '@/features/polls/draft'
import { useSubmitVotes } from '@/features/polls/api'
import type { EventData, PollRow } from './api'

/** Barra fissa in basso: "Salva le mie scelte" → riepilogo → conferma (o stato "salvato"). */
export function SaveChoicesBar({ data, code }: { data: EventData; code: string }) {
  const draft = useVoteDraft()
  const [open, setOpen] = useState(false)
  const count = draft.allSelected().length
  const needsSave = draft.dirty || !draft.submitted

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          {needsSave ? (
            <>
              <p className="min-w-0 flex-1 text-sm">
                {draft.submitted ? (
                  <span className="text-accent">Hai modifiche non salvate</span>
                ) : count === 0 ? (
                  <span className="text-muted">Scegli le opzioni, poi salva</span>
                ) : (
                  <span>
                    <strong>{count}</strong> {count === 1 ? 'scelta' : 'scelte'} da salvare
                  </span>
                )}
              </p>
              <Button onClick={() => setOpen(true)} className="shrink-0 px-5">
                Salva le mie scelte
              </Button>
            </>
          ) : (
            <>
              <p className="min-w-0 flex-1 text-sm text-ok">✓ Scelte salvate: non devi fare altro</p>
              <Button variant="ghost" onClick={() => setOpen(true)} className="shrink-0 text-sm">
                Riepilogo
              </Button>
            </>
          )}
        </div>
      </div>
      {open && <RecapSheet data={data} code={code} onClose={() => setOpen(false)} />}
    </>
  )
}

function RecapSheet({ data, code, onClose }: { data: EventData; code: string; onClose: () => void }) {
  const draft = useVoteDraft()
  const submit = useSubmitVotes(code, data.event.id)
  const [done, setDone] = useState(false)
  const needsSave = draft.dirty || !draft.submitted
  const dialogRef = useRef<HTMLDivElement>(null)

  // Focus nel dialogo, Esc per chiudere, niente scroll della pagina sotto
  useEffect(() => {
    dialogRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  const polls = orderSections(data.event.section_order, data.polls, false)
    .filter((s): s is Extract<typeof s, { kind: 'poll' }> => s.kind === 'poll')
    .map((s) => s.poll)
  const myContributions = data.contributions.filter((c) => c.participant_id === data.me.id)
  const slotLabel = (slotId: string | null) => data.slots.find((s) => s.id === slotId)?.label ?? ''
  const labelOf = (optionId: string) => data.options.find((o) => o.id === optionId)?.label ?? ''

  async function confirm() {
    try {
      await submit.mutateAsync(draft.allSelected())
      draft.clear()
      setDone(true)
    } catch {
      /* errore mostrato sotto */
    }
  }

  function showResults() {
    onClose()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recap-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface outline-none sm:rounded-3xl"
      >
        {done ? (
          <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
            <p className="text-6xl" aria-hidden>
              🎉
            </p>
            <h2 id="recap-title" className="font-display text-2xl font-bold">
              Fatto, grazie {data.me.display_name}!
            </h2>
            <p className="text-muted">
              Le tue scelte sono salvate e <strong className="text-ink">non devi fare altro</strong>.
              {data.event.voting_deadline && (
                <> Puoi tornare qui e cambiarle fino a {formatDateTime(data.event.voting_deadline)}.</>
              )}
            </p>
            <Button block className="h-12" onClick={showResults}>
              Vedi come stanno andando le votazioni
            </Button>
          </div>
        ) : (
          <>
            <header className="border-b border-line px-5 pt-5 pb-4">
              <h2 id="recap-title" className="font-display text-2xl font-bold">
                {needsSave ? 'Ricapitolando…' : 'Le tue scelte'}
              </h2>
              <p className="text-sm text-muted">
                {needsSave ? 'Controlla e conferma: poi non devi fare altro.' : 'Già salvate. Puoi cambiarle finché le votazioni sono aperte.'}
              </p>
            </header>

            <div className="flex flex-col gap-5 overflow-y-auto px-5 py-4">
              <RecapRow emoji="🙋" title="Tu">
                {data.me.display_name}
                {data.me.plus_ones > 0 &&
                  ` +${data.me.plus_ones}${data.me.plus_one_names.length ? ` (${data.me.plus_one_names.join(', ')})` : ''}`}
              </RecapRow>

              {polls.map((poll) => (
                <PollRecap key={poll.id} poll={poll} data={data} labels={draft.selectedIds(poll.id).map(labelOf).filter(Boolean)} />
              ))}

              {data.event.contributions_enabled && (
                <RecapRow emoji={CONTRIBUTIONS_SECTION.emoji} title="Porti">
                  {myContributions.length === 0 ? (
                    <span className="text-muted">Niente, per ora (puoi aggiungerlo in "{CONTRIBUTIONS_SECTION.label}")</span>
                  ) : (
                    <ul className="flex flex-col gap-0.5">
                      {myContributions.map((c) => (
                        <li key={c.id}>
                          {CATEGORY_LABEL[c.category].emoji} {c.slot_id ? slotLabel(c.slot_id) : c.description}
                        </li>
                      ))}
                    </ul>
                  )}
                </RecapRow>
              )}

              {submit.isError && (
                <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
                  {errorMessage(submit.error)}
                </p>
              )}
            </div>

            <footer className="flex flex-col gap-2 border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {needsSave ? (
                <>
                  <Button block className="h-12" onClick={confirm} loading={submit.isPending}>
                    ✓ Conferma e salva
                  </Button>
                  <Button block variant="ghost" onClick={onClose}>
                    Torna a modificare
                  </Button>
                </>
              ) : (
                <Button block variant="secondary" onClick={onClose}>
                  Chiudi
                </Button>
              )}
            </footer>
          </>
        )}
      </div>
    </div>
  )
}

function PollRecap({ poll, data, labels }: { poll: PollRow; data: EventData; labels: string[] }) {
  const deadline = poll.deadline ?? data.event.voting_deadline
  const open = data.event.status === 'open' && (!deadline || new Date(deadline).getTime() > Date.now())
  return (
    <RecapRow emoji={POLL_KIND_LABEL[poll.kind].emoji} title={poll.title}>
      {labels.length > 0 ? (
        labels.join(', ')
      ) : (
        <span className={cx(open ? 'text-accent' : 'text-muted')}>{open ? 'Nessuna scelta' : 'Votazione chiusa'}</span>
      )}
    </RecapRow>
  )
}

function RecapRow({ emoji, title, children }: { emoji: string; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden className="text-2xl leading-7">
        {emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</p>
        <div className="mt-0.5 font-medium">{children}</div>
      </div>
    </div>
  )
}
