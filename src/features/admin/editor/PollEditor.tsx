import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button, TextField, cx } from '@/components/ui'
import { useToast } from '@/components/toast'
import { errorMessage } from '@/lib/errors'
import { fromLocalInputValue, toLocalInputValue } from '@/lib/dates'
import type { Enums, Tables } from '@/lib/database.types'
import { useDeletePoll, useUpdatePoll, type AdminEventData } from './api'
import { OptionsEditor } from './OptionsEditor'

const VISIBILITY: { value: Enums<'results_visibility'>; label: string }[] = [
  { value: 'after_vote', label: 'Dopo aver votato' },
  { value: 'after_close', label: 'A votazione chiusa' },
  { value: 'always', label: 'Sempre' },
]

const pollSchema = z.object({
  title: z.string().trim().min(1, 'Inserisci un titolo').max(80, 'Massimo 80 caratteri'),
  info_note: z.string().trim().max(300, 'Nota troppo lunga'),
})

type Props = { data: AdminEventData; poll: Tables<'polls'>; sectionOrder: string[]; onDeleted: () => void }

export function PollEditor({ data, poll, sectionOrder, onDeleted }: Props) {
  const toast = useToast()
  const update = useUpdatePoll(data.event.id)
  const del = useDeletePoll(data.event.id)

  const [title, setTitle] = useState(poll.title)
  const [mode, setMode] = useState(poll.mode)
  const [visibility, setVisibility] = useState(poll.visibility)
  const [allowProposals, setAllowProposals] = useState(poll.allow_guest_proposals)
  const [deadline, setDeadline] = useState(toLocalInputValue(poll.deadline))
  const [infoNote, setInfoNote] = useState(poll.info_note ?? '')
  const [error, setError] = useState<string | null>(null)

  const votes = data.votes.filter((v) => v.poll_id === poll.id).length

  function save(e: FormEvent) {
    e.preventDefault()
    const parsed = pollSchema.safeParse({ title, info_note: infoNote })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    setError(null)
    update.mutate(
      {
        id: poll.id,
        values: {
          title: parsed.data.title,
          info_note: parsed.data.info_note || null,
          mode,
          visibility,
          allow_guest_proposals: allowProposals,
          deadline: fromLocalInputValue(deadline),
        },
      },
      { onSuccess: () => toast.info('Sondaggio salvato'), onError: (err) => toast.error(errorMessage(err)) },
    )
  }

  function remove() {
    const warn = votes > 0 ? ` Ha già ${votes} voti.` : ''
    if (!window.confirm(`Eliminare la sezione "${poll.title}" con tutte le opzioni?${warn}`)) return
    del.mutate({ id: poll.id, sectionOrder }, { onSuccess: onDeleted, onError: (err) => toast.error(errorMessage(err)) })
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={save} className="flex flex-col gap-4" noValidate>
        <TextField label="Titolo" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} error={error} />

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-muted">Modalità di voto</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['single', 'multi'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cx(
                  'min-h-11 rounded-xl border px-3 text-sm',
                  mode === m ? 'border-brand bg-brand/15 text-ink' : 'border-line bg-surface text-muted',
                )}
              >
                {m === 'single' ? 'Una sola scelta' : 'Tutto ciò che va bene'}
              </button>
            ))}
          </div>
          {votes > 0 && mode !== poll.mode && (
            <p className="mt-1.5 text-xs text-accent">Attenzione: ci sono già {votes} voti espressi con l'altra modalità.</p>
          )}
        </fieldset>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
          Risultati visibili agli ospiti
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as Enums<'results_visibility'>)}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-ink"
          >
            {VISIBILITY.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={allowProposals}
            onChange={(e) => setAllowProposals(e.target.checked)}
            className="h-5 w-5 accent-[var(--color-brand)]"
          />
          Gli ospiti possono proporre opzioni
        </label>

        <TextField
          label="Scadenza propria (facoltativa)"
          type="datetime-local"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          hint="Vuoto = vale la scadenza della serata"
        />
        <TextField
          label="Nota fissa (facoltativa)"
          value={infoNote}
          onChange={(e) => setInfoNote(e.target.value)}
          maxLength={300}
          placeholder={poll.kind === 'switch' ? '4 controller già disponibili 🎮' : ''}
        />

        <Button type="submit" variant="secondary" loading={update.isPending}>
          Salva impostazioni
        </Button>
      </form>

      <OptionsEditor data={data} poll={poll} />

      <Button variant="danger" onClick={remove} loading={del.isPending}>
        Elimina sezione
      </Button>
    </div>
  )
}
