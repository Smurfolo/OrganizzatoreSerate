import { useParams, Link } from 'react-router'
import { Card, ErrorBox, FullPageSpinner } from '@/components/ui'
import { isValidCode, normalizeCode } from '@/lib/codes'
import { errorMessage } from '@/lib/errors'
import { usePeekEvent, useEventData } from './api'
import { JoinForm } from './JoinForm'
import { EventView } from './EventView'

export function EventPage() {
  const params = useParams()
  const code = normalizeCode(params.code ?? '')

  if (!isValidCode(code)) return <Unavailable message="Codice non valido" />
  return <EventByCode code={code} />
}

function EventByCode({ code }: { code: string }) {
  const data = useEventData(code)

  if (data.isPending) return <FullPageSpinner />
  if (data.isError) return <Unavailable message={errorMessage(data.error)} />
  if (!data.data) return <JoinScreen code={code} />
  return <EventView data={data.data} code={code} />
}

/** Ospite non ancora entrato: anteprima dell'evento + nome e +1. */
function JoinScreen({ code }: { code: string }) {
  const peek = usePeekEvent(code)

  if (peek.isPending) return <FullPageSpinner />
  if (peek.isError) return <Unavailable message={errorMessage(peek.error)} />

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pt-12 pb-10">
      <header>
        <p className="text-sm font-semibold tracking-wide text-accent uppercase">Sei invitato a</p>
        <h1 className="mt-1 font-display text-3xl font-bold">{peek.data.title}</h1>
        {peek.data.date_label && <p className="mt-1 text-muted">{peek.data.date_label}</p>}
      </header>
      <Card>
        <JoinForm code={code} />
      </Card>
    </main>
  )
}

function Unavailable({ message }: { message: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <ErrorBox>{message}</ErrorBox>
      <Link to="/" className="text-center text-muted underline underline-offset-4">
        Torna alla home
      </Link>
    </main>
  )
}
