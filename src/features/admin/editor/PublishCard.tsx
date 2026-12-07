import { useNavigate } from 'react-router'
import { Button, Card, Chip } from '@/components/ui'
import { QrCode } from '@/components/QrCode'
import { useToast } from '@/components/toast'
import { eventLink } from '@/lib/codes'
import { errorMessage } from '@/lib/errors'
import { formatDateTime } from '@/lib/dates'
import { STATUS_LABEL } from '@/lib/labels'
import type { Tables, TablesUpdate } from '@/lib/database.types'
import { useDeleteEvent, useRegenerateCode, useUpdateEvent } from './api'

const DAY = 24 * 3_600_000

export function PublishCard({ event, pollCount }: { event: Tables<'events'>; pollCount: number }) {
  const toast = useToast()
  const navigate = useNavigate()
  const update = useUpdateEvent(event.id)
  const regenerate = useRegenerateCode(event.id)
  const del = useDeleteEvent()
  const link = eventLink(event.code)
  const deadlinePassed = !!event.voting_deadline && new Date(event.voting_deadline) <= new Date()

  function set(values: TablesUpdate<'events'>, message: string) {
    update.mutate(values, { onSuccess: () => toast.info(message), onError: (err) => toast.error(errorMessage(err)) })
  }

  function extended(): string {
    const base = Math.max(Date.now(), event.voting_deadline ? new Date(event.voting_deadline).getTime() : 0)
    return new Date(base + DAY).toISOString()
  }

  function publish() {
    if (pollCount === 0 && !window.confirm('Non ci sono sondaggi: pubblicare comunque?')) return
    if (deadlinePassed) {
      toast.error('La scadenza delle votazioni è già passata: aggiornala nelle info.')
      return
    }
    set({ status: 'open' }, 'Serata pubblicata! 🎉')
  }

  function reopen() {
    set(deadlinePassed ? { status: 'open', voting_deadline: extended() } : { status: 'open' }, deadlinePassed ? 'Riaperta per 24 ore' : 'Votazioni riaperte')
  }

  async function share() {
    const text = `${event.title}${event.date_label ? ` — ${event.date_label}` : ''}\nEntra con il codice ${event.code}: ${link}`
    try {
      if (navigator.share) await navigator.share({ title: event.title, text })
      else {
        await navigator.clipboard.writeText(text)
        toast.info('Messaggio copiato: incollalo su WhatsApp')
      }
    } catch {
      /* condivisione annullata */
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      toast.info('Link copiato')
    } catch {
      toast.error('Copia non riuscita: seleziona il link a mano')
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Pubblicazione</h2>
        <Chip className={event.status === 'open' ? 'bg-ok/15 text-ok' : undefined}>{STATUS_LABEL[event.status]}</Chip>
      </div>

      {event.status === 'draft' ? (
        <>
          <p className="text-sm text-muted">
            La serata è in bozza: gli ospiti non possono entrare. Quando è pronta, pubblicala per ottenere link e QR.
          </p>
          <Button onClick={publish} loading={update.isPending}>
            🚀 Pubblica
          </Button>
        </>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-2 p-4">
            <p className="font-mono text-4xl font-bold tracking-[0.3em]">{event.code}</p>
            <QrCode value={link} size={180} className="rounded-xl" />
            <p className="w-full truncate text-center text-xs text-muted" title={link}>
              {link}
            </p>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button variant="secondary" onClick={copyLink}>
                Copia link
              </Button>
              <Button variant="secondary" onClick={share}>
                Condividi
              </Button>
            </div>
          </div>

          {event.voting_deadline && (
            <p className="text-sm text-muted">
              Votazioni {deadlinePassed ? 'scadute' : 'aperte fino a'} {formatDateTime(event.voting_deadline)}
            </p>
          )}

          {/* Link a Monitor e Locandina: tornano con le milestone 8 e 9 */}

          <div className="flex flex-col gap-2">
            {event.status === 'open' && (
              <>
                <Button variant="secondary" onClick={() => set({ voting_deadline: extended() }, 'Scadenza prolungata di 24 ore')}>
                  ⏳ Prolunga di 24 ore
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => window.confirm('Chiudere subito le votazioni?') && set({ status: 'closed' }, 'Votazioni chiuse')}
                >
                  🔒 Chiudi votazioni ora
                </Button>
              </>
            )}
            {event.status === 'closed' && (
              <>
                <Button variant="secondary" onClick={reopen}>
                  🔓 Riapri votazioni
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    window.confirm('Archiviare la serata? Gli ospiti non potranno più aprirla.') && set({ status: 'archived' }, 'Serata archiviata')
                  }
                >
                  🗄️ Archivia nello storico
                </Button>
              </>
            )}
            {event.status === 'archived' && (
              <Button variant="secondary" onClick={() => set({ status: 'closed' }, 'Serata ripristinata (chiusa)')}>
                ↩️ Ripristina dall'archivio
              </Button>
            )}
            {event.status !== 'archived' && (
              <Button
                variant="ghost"
                loading={regenerate.isPending}
                onClick={() =>
                  window.confirm('Rigenerare il codice? Il vecchio link smetterà di funzionare per chi non è ancora entrato.') &&
                  regenerate.mutate(undefined, {
                    onSuccess: (code) => toast.info(`Nuovo codice: ${code}`),
                    onError: (err) => toast.error(errorMessage(err)),
                  })
                }
              >
                🔁 Rigenera codice
              </Button>
            )}
          </div>
        </>
      )}

      <Button
        variant="danger"
        loading={del.isPending}
        onClick={() => {
          if (!window.confirm(`Eliminare definitivamente "${event.title}" con voti e partecipanti?`)) return
          del.mutate(event.id, {
            onSuccess: () => navigate('/admin', { replace: true }),
            onError: (err) => toast.error(errorMessage(err)),
          })
        }}
      >
        Elimina serata
      </Button>
    </Card>
  )
}
