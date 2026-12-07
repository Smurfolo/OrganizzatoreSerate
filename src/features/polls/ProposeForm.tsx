import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button, Card, TextField, cx } from '@/components/ui'
import { useToast } from '@/components/toast'
import { errorMessage } from '@/lib/errors'
import type { Json } from '@/lib/database.types'
import type { PollRow } from '@/features/event/api'
import { useProposeOption } from './api'

const optionalInt = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((s) => (s === '' ? undefined : Number(s)))
    .pipe(z.number().int(`Numero intero`).min(min, `Minimo ${min}`).max(max, `Massimo ${max}`).optional())

const proposalSchema = z
  .object({
    label: z.string().trim().min(1, 'Scrivi un nome').max(120, 'Massimo 120 caratteri'),
    minPlayers: optionalInt(1, 30),
    maxPlayers: optionalInt(1, 30),
    duration: optionalInt(1, 600),
    year: optionalInt(1888, 2100),
  })
  .refine((v) => !v.minPlayers || !v.maxPlayers || v.minPlayers <= v.maxPlayers, {
    message: 'Il minimo di giocatori supera il massimo',
  })

type Props = {
  code: string
  poll: PollRow
  meId: string
  bring: boolean
  onClose: () => void
  /** id reale della proposta appena salvata (per selezionarla nella bozza) */
  onCreated?: (optionId: string) => void
}

export function ProposeForm({ code, poll, meId, bring, onClose, onCreated }: Props) {
  const toast = useToast()
  const propose = useProposeOption(code, poll, meId)
  const isGame = poll.kind === 'boardgame' || poll.kind === 'switch'
  const isCinema = poll.kind === 'cinema'

  const [label, setLabel] = useState('')
  const [minPlayers, setMinPlayers] = useState('')
  const [maxPlayers, setMaxPlayers] = useState('')
  const [duration, setDuration] = useState('')
  const [year, setYear] = useState('')
  const [cinemaKind, setCinemaKind] = useState<'movie' | 'series'>('movie')
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = proposalSchema.safeParse({ label, minPlayers, maxPlayers, duration, year })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    const v = parsed.data
    const metadata: Record<string, Json> = {}
    if (isGame) {
      if (v.minPlayers) metadata.min_players = v.minPlayers
      if (v.maxPlayers) metadata.max_players = v.maxPlayers
      if (v.duration) metadata.duration_min = v.duration
    }
    if (isCinema) {
      metadata.kind = cinemaKind
      if (v.year) metadata.year = v.year
      if (v.duration && cinemaKind === 'movie') metadata.duration_min = v.duration
    }
    setError(null)
    // mutateAsync: la promise si risolve anche se il form è già stato chiuso (le callback di mutate no)
    propose
      .mutateAsync({ label: v.label, metadata, bring })
      .then((optionId) => {
        onCreated?.(optionId)
        toast.info(bring ? 'Gioco aggiunto e scelto: ricordati di salvare' : 'Proposta aggiunta e scelta: ricordati di salvare')
      })
      .catch((err) => toast.error(errorMessage(err)))
    onClose() // aggiornamento ottimistico: la proposta compare subito in lista
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <h3 className="font-semibold">{bring ? '🎒 Porto io un gioco' : '+ La tua proposta'}</h3>
        <TextField
          label={isGame ? 'Nome del gioco' : isCinema ? 'Titolo' : 'Cosa proponi?'}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={120}
          autoFocus
          error={error}
        />

        {isCinema && (
          <fieldset className="flex gap-2">
            <legend className="mb-1.5 text-sm font-medium text-muted">Tipo</legend>
            {(['movie', 'series'] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={cinemaKind === k}
                onClick={() => setCinemaKind(k)}
                className={cx(
                  'min-h-11 flex-1 rounded-xl border px-3 font-medium',
                  cinemaKind === k ? 'border-brand bg-brand/15 text-ink' : 'border-line bg-surface-2 text-muted',
                )}
              >
                {k === 'movie' ? '🎬 Film' : '📺 Serie'}
              </button>
            ))}
          </fieldset>
        )}

        {isGame && (
          <div className="grid grid-cols-3 gap-2">
            <TextField label="Gioc. min" inputMode="numeric" value={minPlayers} onChange={(e) => setMinPlayers(e.target.value)} />
            <TextField label="Gioc. max" inputMode="numeric" value={maxPlayers} onChange={(e) => setMaxPlayers(e.target.value)} />
            <TextField label="Minuti" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
        )}
        {isCinema && (
          <div className="grid grid-cols-2 gap-2">
            <TextField label="Anno (facoltativo)" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
            {cinemaKind === 'movie' && (
              <TextField label="Durata in minuti" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
            )}
          </div>
        )}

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
