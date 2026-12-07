// Date e ore in it-IT, fuso Europe/Rome (SPEC §9)

export const TIME_ZONE = 'Europe/Rome'

const dateTimeFmt = new Intl.DateTimeFormat('it-IT', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

const dateFmt = new Intl.DateTimeFormat('it-IT', {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dateTimeFmt.format(new Date(iso)) : ''
}

export function formatDate(iso: string | null | undefined): string {
  return iso ? dateFmt.format(new Date(iso)) : ''
}

/** Scadenza effettiva di un sondaggio: la sua, altrimenti quella dell'evento. */
export function effectiveDeadline(pollDeadline: string | null, eventDeadline: string | null): string | null {
  return pollDeadline ?? eventDeadline
}

/** "2g 4h", "3h 12m", "4m 05s" — null se la scadenza è passata o assente. */
export function formatRemaining(ms: number): string {
  if (ms <= 0) return '0s'
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (d > 0) return `${d}g ${h}h`
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  return `${m}m ${String(sec).padStart(2, '0')}s`
}

/** Converte un ISO in valore per <input type="datetime-local"> nel fuso Europe/Rome. */
export function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso))
  return parts.replace(' ', 'T')
}

/** Interpreta un valore datetime-local come ora di Roma e restituisce un ISO UTC. */
export function fromLocalInputValue(value: string): string | null {
  if (!value) return null
  const [datePart, timePart] = value.split('T')
  const [y, mo, d] = datePart.split('-').map(Number)
  const [h, mi] = timePart.split(':').map(Number)
  // Primo tentativo trattando l'ora come UTC, poi correggo con l'offset di Roma in quell'istante
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const offset = romeOffsetMinutes(new Date(guess))
  return new Date(guess - offset * 60_000).toISOString()
}

function romeOffsetMinutes(date: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName')?.value
  const match = name?.match(/GMT([+-])(\d{2}):(\d{2})/)
  if (!match) return 0
  const sign = match[1] === '-' ? -1 : 1
  return sign * (Number(match[2]) * 60 + Number(match[3]))
}
