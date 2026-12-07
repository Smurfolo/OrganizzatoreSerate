import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button, Card, EmptyState, TextField, cx } from '@/components/ui'
import { useToast } from '@/components/toast'
import { CATEGORY_LABEL, CONTRIBUTIONS_SECTION } from '@/lib/labels'
import { errorMessage } from '@/lib/errors'
import type { Enums } from '@/lib/database.types'
import type { ContributionRow, EventData } from '@/features/event/api'
import { useAddFreeContribution, useCancelContribution, useClaimSlot } from './api'

type Props = { data: EventData; code: string; eventOpen: boolean }

/** Sempre visibile a tutti, indipendentemente dalle regole dei risultati (SPEC §4.5). */
export function ContributionsSection({ data, code, eventOpen }: Props) {
  const toast = useToast()
  const claim = useClaimSlot(code)
  const cancel = useCancelContribution(code)
  const [adding, setAdding] = useState(false)

  const nameOf = (id: string) => data.participants.find((p) => p.id === id)?.display_name ?? 'un ospite'
  const freeItems = data.contributions.filter((c) => !c.slot_id)
  const isMine = (c: ContributionRow) => c.participant_id === data.me.id

  function onCancel(c: ContributionRow) {
    if (c.id.startsWith('tmp-')) return
    cancel.mutate(c.id, { onError: (err) => toast.error(errorMessage(err)) })
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-bold">
        <span aria-hidden>{CONTRIBUTIONS_SECTION.emoji}</span> {CONTRIBUTIONS_SECTION.label}
      </h2>

      {data.slots.length === 0 && freeItems.length === 0 && <EmptyState>Nessuno porta ancora nulla 👀</EmptyState>}

      {data.slots.length > 0 && (
        <ul className="flex flex-col gap-2">
          {data.slots.map((slot) => {
            const taken = data.contributions.filter((c) => c.slot_id === slot.id)
            const full = taken.length >= slot.quantity_needed
            const mine = taken.find(isMine)
            const cat = CATEGORY_LABEL[slot.category]
            return (
              <li
                key={slot.id}
                className={cx(
                  'flex items-center gap-3 rounded-2xl border bg-surface px-4 py-3',
                  full ? 'border-ok/40' : 'border-line',
                )}
              >
                <span aria-hidden className="text-2xl">
                  {full ? '✅' : cat.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {slot.label}
                    {slot.quantity_needed > 1 && <span className="text-muted"> ×{slot.quantity_needed}</span>}
                  </p>
                  <p className="text-sm text-muted">
                    {taken.length === 0
                      ? `Nessuno porta ancora ${slot.label.toLowerCase()} 👀`
                      : `${full ? 'Coperto' : `${taken.length}/${slot.quantity_needed} coperto`} · ${taken
                          .map((c) => (isMine(c) ? 'tu' : nameOf(c.participant_id)))
                          .join(', ')}`}
                  </p>
                </div>
                {eventOpen &&
                  (mine ? (
                    <Button variant="ghost" className="shrink-0 text-sm" onClick={() => onCancel(mine)}>
                      Annulla
                    </Button>
                  ) : (
                    !full && (
                      <Button
                        className="shrink-0 text-sm"
                        onClick={() => claim.mutate(slot, { onError: (err) => toast.error(errorMessage(err)) })}
                      >
                        Lo porto io
                      </Button>
                    )
                  ))}
              </li>
            )
          })}
        </ul>
      )}

      {freeItems.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">Porto io…</h3>
          <ul className="flex flex-col gap-2">
            {freeItems.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <span aria-hidden className="text-2xl">
                  {CATEGORY_LABEL[c.category].emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.description}</p>
                  <p className="text-sm text-muted">
                    {CATEGORY_LABEL[c.category].label} · {isMine(c) ? 'tu' : nameOf(c.participant_id)}
                  </p>
                </div>
                {eventOpen && isMine(c) && (
                  <Button variant="ghost" className="shrink-0 text-sm" onClick={() => onCancel(c)}>
                    Annulla
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {eventOpen &&
        (adding ? (
          <FreeContributionForm data={data} code={code} onClose={() => setAdding(false)} />
        ) : (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            + Porto io…
          </Button>
        ))}
    </div>
  )
}

const CATEGORIES = Object.keys(CATEGORY_LABEL) as Enums<'contribution_category'>[]

const freeSchema = z.object({
  description: z.string().trim().min(1, 'Scrivi cosa porti').max(200, 'Massimo 200 caratteri'),
})

function FreeContributionForm({ data, code, onClose }: { data: EventData; code: string; onClose: () => void }) {
  const toast = useToast()
  const add = useAddFreeContribution(code, data.event.id, data.me.id)
  const [category, setCategory] = useState<Enums<'contribution_category'>>('dolce')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = freeSchema.safeParse({ description })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    add.mutate({ category, description: parsed.data.description }, { onError: (err) => toast.error(errorMessage(err)) })
    onClose()
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-muted">Categoria</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cx(
                  'min-h-10 rounded-full border px-3 text-sm',
                  category === c ? 'border-brand bg-brand/15 text-ink' : 'border-line bg-surface-2 text-muted',
                )}
              >
                {CATEGORY_LABEL[c].emoji} {CATEGORY_LABEL[c].label}
              </button>
            ))}
          </div>
        </fieldset>
        <TextField
          label="Cosa porti?"
          placeholder="Es. Tiramisù fatto in casa"
          value={description}
          maxLength={200}
          onChange={(e) => setDescription(e.target.value)}
          error={error}
          autoFocus
        />
        <div className="flex gap-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>
            Annulla
          </Button>
          <Button type="submit" className="flex-1">
            Aggiungi
          </Button>
        </div>
      </form>
    </Card>
  )
}
