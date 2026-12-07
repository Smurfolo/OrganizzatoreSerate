import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button, ErrorBox, TextArea, TextField } from '@/components/ui'
import { fromLocalInputValue, toLocalInputValue } from '@/lib/dates'
import type { Tables, TablesUpdate } from '@/lib/database.types'

const infoSchema = z.object({
  title: z.string().trim().min(1, 'Inserisci un titolo').max(120, 'Massimo 120 caratteri'),
  date_label: z.string().trim().max(80, 'Data: massimo 80 caratteri'),
  description: z.string().trim().max(1000, 'Descrizione troppo lunga'),
  deadline: z.string(),
  expected_guests: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && +v >= 1 && +v <= 200), 'Ospiti previsti: un numero da 1 a 200'),
})

type Props = {
  event?: Tables<'events'>
  submitLabel: string
  loading?: boolean
  onSubmit: (values: TablesUpdate<'events'> & { title: string }) => void
}

export function EventInfoForm({ event, submitLabel, loading, onSubmit }: Props) {
  const [title, setTitle] = useState(event?.title ?? '')
  const [dateLabel, setDateLabel] = useState(event?.date_label ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [deadline, setDeadline] = useState(toLocalInputValue(event?.voting_deadline))
  const [guests, setGuests] = useState(event?.expected_guests?.toString() ?? '')
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = infoSchema.safeParse({ title, date_label: dateLabel, description, deadline, expected_guests: guests })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    const v = parsed.data
    const votingDeadline = fromLocalInputValue(v.deadline)
    if (votingDeadline && !event && new Date(votingDeadline) < new Date()) {
      setError('La scadenza delle votazioni è già passata')
      return
    }
    setError(null)
    onSubmit({
      title: v.title,
      date_label: v.date_label || null,
      description: v.description || null,
      voting_deadline: votingDeadline,
      expected_guests: v.expected_guests ? Number(v.expected_guests) : null,
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <TextField label="Titolo" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Serata giochi d'inverno" />
      <TextField
        label="Data (testo libero)"
        value={dateLabel}
        onChange={(e) => setDateLabel(e.target.value)}
        maxLength={80}
        placeholder="Sabato 14, ore 20"
      />
      <TextArea label="Descrizione breve" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label="Scadenza votazioni"
          type="datetime-local"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          hint="Ora italiana. Vuoto = nessuna scadenza"
        />
        <TextField label="Ospiti previsti" inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value)} placeholder="8" />
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <Button type="submit" loading={loading}>
        {submitLabel}
      </Button>
    </form>
  )
}
