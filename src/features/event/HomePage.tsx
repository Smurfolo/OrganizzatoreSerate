import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, Card } from '@/components/ui'
import { CODE_LENGTH, isValidCode, normalizeCode } from '@/lib/codes'
import { formatDateTime } from '@/lib/dates'
import { useMyEvents } from './api'

export function HomePage() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const myEvents = useMyEvents()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!isValidCode(code)) {
      setError('Codice non valido')
      return
    }
    navigate(`/e/${code}`)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 pt-16 pb-10">
      <header className="text-center">
        <p className="text-5xl" aria-hidden>
          🎲🍕🎬
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold">Serata</h1>
        <p className="mt-2 text-muted">Inserisci il codice che ti hanno mandato</p>
      </header>

      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <label htmlFor="event-code" className="sr-only">
          Codice serata
        </label>
        <input
          id="event-code"
          value={code}
          onChange={(e) => {
            setCode(normalizeCode(e.target.value))
            setError(null)
          }}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={CODE_LENGTH}
          placeholder="ABC234"
          aria-invalid={!!error}
          aria-describedby={error ? 'code-error' : undefined}
          className="h-20 rounded-2xl border-2 border-line bg-surface text-center font-mono text-4xl tracking-[0.35em] text-ink uppercase placeholder:text-muted/30 focus:border-accent focus:outline-none"
        />
        {error && (
          <p id="code-error" role="alert" className="text-center text-danger">
            {error}
          </p>
        )}
        <Button type="submit" block className="h-14 text-lg" disabled={code.length !== CODE_LENGTH}>
          Entra
        </Button>
      </form>

      {!!myEvents.data?.length && (
        <section aria-labelledby="my-events-title" className="flex flex-col gap-3">
          <h2 id="my-events-title" className="text-sm font-semibold tracking-wide text-muted uppercase">
            Le tue serate
          </h2>
          {myEvents.data.map((ev) => (
            <Link key={ev.id} to={`/e/${ev.code}`} className="block">
              <Card className="transition hover:border-accent">
                <p className="font-semibold">{ev.title}</p>
                <p className="mt-1 text-sm text-muted">
                  {[ev.date_label, `sei ${ev.display_name}`].filter(Boolean).join(' · ')}
                </p>
                {ev.voting_deadline && (
                  <p className="mt-1 text-xs text-muted">Voti fino a {formatDateTime(ev.voting_deadline)}</p>
                )}
              </Card>
            </Link>
          ))}
        </section>
      )}

      <footer className="mt-auto text-center">
        <Link to="/admin" className="text-sm text-muted underline-offset-4 hover:underline">
          Area organizzatore
        </Link>
      </footer>
    </main>
  )
}
