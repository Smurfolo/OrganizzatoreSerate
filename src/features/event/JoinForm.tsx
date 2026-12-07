import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button, ErrorBox, TextField } from '@/components/ui'
import { errorMessage } from '@/lib/errors'
import { useJoinEvent } from './api'

const MAX_PLUS_ONES = 5

const joinSchema = z.object({
  name: z.string().trim().min(1, 'Inserisci il tuo nome').max(40, 'Massimo 40 caratteri'),
  plusOnes: z.number().int().min(0).max(MAX_PLUS_ONES),
  plusOneNames: z.array(z.string().trim().max(40, 'Massimo 40 caratteri')),
})

type Props = {
  code: string
  initial?: { name: string; plusOnes: number; plusOneNames: string[] }
  submitLabel?: string
  onDone?: () => void
  onCancel?: () => void
}

export function JoinForm({ code, initial, submitLabel = 'Entra nella serata', onDone, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [plusOnes, setPlusOnes] = useState(initial?.plusOnes ?? 0)
  const [names, setNames] = useState<string[]>(() => padNames(initial?.plusOneNames ?? [], MAX_PLUS_ONES))
  const [fieldError, setFieldError] = useState<string | null>(null)
  const join = useJoinEvent(code)

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = joinSchema.safeParse({ name, plusOnes, plusOneNames: names.slice(0, plusOnes) })
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    setFieldError(null)
    join.mutate(
      { ...parsed.data, plusOneNames: parsed.data.plusOneNames.filter(Boolean) },
      { onSuccess: () => onDone?.() },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <TextField
        label="Come ti chiami?"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        autoComplete="given-name"
        placeholder="Es. Marco"
        error={fieldError}
        autoFocus={!initial}
      />

      <div className="flex flex-col gap-2">
        <span id="plus-ones-label" className="text-sm font-medium text-muted">
          Porti qualcuno?
        </span>
        <div className="flex items-center gap-3" role="group" aria-labelledby="plus-ones-label">
          <Button
            type="button"
            variant="secondary"
            className="w-12 text-xl"
            aria-label="Togli un accompagnatore"
            disabled={plusOnes === 0}
            onClick={() => setPlusOnes((n) => Math.max(0, n - 1))}
          >
            −
          </Button>
          <output aria-live="polite" className="min-w-16 text-center text-lg font-semibold">
            {plusOnes === 0 ? 'Solo io' : `+${plusOnes}`}
          </output>
          <Button
            type="button"
            variant="secondary"
            className="w-12 text-xl"
            aria-label="Aggiungi un accompagnatore"
            disabled={plusOnes === MAX_PLUS_ONES}
            onClick={() => setPlusOnes((n) => Math.min(MAX_PLUS_ONES, n + 1))}
          >
            +
          </Button>
        </div>
      </div>

      {plusOnes > 0 && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: plusOnes }, (_, i) => (
            <TextField
              key={i}
              label={`Nome accompagnatore ${i + 1} (facoltativo)`}
              value={names[i]}
              maxLength={40}
              onChange={(e) => setNames((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
            />
          ))}
        </div>
      )}

      {join.isError && <ErrorBox>{errorMessage(join.error)}</ErrorBox>}

      <div className="flex flex-col gap-2">
        <Button type="submit" block loading={join.isPending} className="h-12">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" block onClick={onCancel}>
            Annulla
          </Button>
        )}
      </div>
    </form>
  )
}

function padNames(names: string[], length: number): string[] {
  return Array.from({ length }, (_, i) => names[i] ?? '')
}
