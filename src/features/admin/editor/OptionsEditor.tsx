import { useMemo, useState, type FormEvent } from 'react'
import { Button, EmptyState, Spinner } from '@/components/ui'
import { useToast } from '@/components/toast'
import { errorMessage } from '@/lib/errors'
import type { Tables } from '@/lib/database.types'
import { metaChips, parseOptionMeta } from '@/features/polls/meta'
import { EMPTY_FILTERS, filterCatalog, useCatalog, useSaveCatalogItem, type CatalogFilters } from '@/features/catalog/api'
import { CatalogFilterBar } from '@/features/catalog/CatalogFilterBar'
import { CatalogCard } from '@/features/catalog/CatalogCard'
import type { CatalogKind } from '@/features/catalog/schemas'
import {
  POLL_CATALOG_KINDS,
  optionFromCatalog,
  useAddOptions,
  useDeleteOption,
  usePromoteOption,
  type AdminEventData,
} from './api'

type Props = { data: AdminEventData; poll: Tables<'polls'> }

export function OptionsEditor({ data, poll }: Props) {
  const toast = useToast()
  const del = useDeleteOption(data.event.id)
  const promote = usePromoteOption(data.event.id)
  const [picking, setPicking] = useState(false)

  const options = data.options.filter((o) => o.poll_id === poll.id)
  const votesOf = (id: string) => data.votes.filter((v) => v.option_id === id).length
  const nameOf = (id: string | null) => data.participants.find((p) => p.id === id)?.display_name ?? 'ospite'

  function remove(option: Tables<'poll_options'>) {
    const n = votesOf(option.id)
    const msg = n > 0 ? `"${option.label}" ha già ${n} voti: eliminarla comunque?` : `Eliminare "${option.label}"?`
    if (!window.confirm(msg)) return
    del.mutate(option.id, { onError: (err) => toast.error(errorMessage(err)) })
  }

  function promotionKind(option: Tables<'poll_options'>): CatalogKind | null {
    const kinds = POLL_CATALOG_KINDS[poll.kind]
    if (poll.kind === 'cinema') return parseOptionMeta(option.metadata).kind === 'series' ? 'series' : 'movie'
    return kinds.length === 1 ? kinds[0] : null
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">Opzioni ({options.length})</h3>

      {options.length === 0 ? (
        <EmptyState>Nessuna opzione: aggiungile dal catalogo o scrivile a mano.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {options.map((o) => {
            const chips = metaChips(parseOptionMeta(o.metadata))
            const kind = promotionKind(o)
            return (
              <li key={o.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
                {o.image_url && <img src={o.image_url} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{o.label}</p>
                  <p className="truncate text-xs text-muted">
                    {[
                      `${votesOf(o.id)} voti`,
                      o.brought_by ? `🎒 ${nameOf(o.brought_by)}` : o.proposed_by ? `proposta da ${nameOf(o.proposed_by)}` : null,
                      ...chips,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {!o.catalog_item_id && o.proposed_by && kind && (
                  <Button
                    variant="ghost"
                    className="shrink-0 px-2 text-xs"
                    loading={promote.isPending && promote.variables?.option.id === o.id}
                    onClick={() =>
                      promote.mutate(
                        { option: o, kind },
                        { onSuccess: () => toast.info('Aggiunto al catalogo'), onError: (err) => toast.error(errorMessage(err)) },
                      )
                    }
                  >
                    📚 In catalogo
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => remove(o)}
                  aria-label={`Elimina ${o.label}`}
                  className="h-11 w-11 shrink-0 rounded-xl text-muted hover:bg-surface-2 hover:text-danger"
                >
                  ✕
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {picking ? (
        <CatalogPicker data={data} poll={poll} onClose={() => setPicking(false)} />
      ) : (
        <Button variant="secondary" onClick={() => setPicking(true)}>
          📚 Aggiungi dal catalogo
        </Button>
      )}
      <FreeOptionForm data={data} poll={poll} />
    </div>
  )
}

function CatalogPicker({ data, poll, onClose }: Props & { onClose: () => void }) {
  const toast = useToast()
  const catalog = useCatalog()
  const add = useAddOptions(data.event.id)
  const kinds = POLL_CATALOG_KINDS[poll.kind]

  // Numero giocatori precompilato: ospiti previsti, oppure partecipanti reali + accompagnatori (SPEC §5.2)
  const realPeople = data.participants.reduce((sum, p) => sum + 1 + p.plus_ones, 0)
  const isGame = poll.kind === 'boardgame' || poll.kind === 'switch'
  const [filters, setFilters] = useState<CatalogFilters>({
    ...EMPTY_FILTERS,
    kinds,
    players: isGame ? (realPeople || data.event.expected_guests || null) : null,
  })
  const presets = [
    ...(data.event.expected_guests ? [{ label: 'Previsti', value: data.event.expected_guests }] : []),
    ...(realPeople ? [{ label: 'Iscritti', value: realPeople }] : []),
  ]

  const inPoll = useMemo(
    () => new Set(data.options.filter((o) => o.poll_id === poll.id).map((o) => o.catalog_item_id)),
    [data.options, poll.id],
  )
  const items = useMemo(() => filterCatalog(catalog.data ?? [], filters), [catalog.data, filters])

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/50 bg-surface p-3">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold">Dal catalogo</h4>
        <Button variant="ghost" className="text-sm" onClick={onClose}>
          Chiudi
        </Button>
      </div>
      <CatalogFilterBar filters={filters} onChange={setFilters} kinds={kinds} playerPresets={presets} />
      {catalog.isPending ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState>Nessun elemento con questi filtri.</EmptyState>
      ) : (
        <ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
          {items.map((item) => {
            const added = inPoll.has(item.id)
            return (
              <li key={item.id}>
                <CatalogCard
                  item={item}
                  action={
                    <Button
                      variant={added ? 'ghost' : 'primary'}
                      className="shrink-0 px-3 text-sm"
                      disabled={added || add.isPending}
                      onClick={() => add.mutate([optionFromCatalog(poll.id, item)], { onError: (err) => toast.error(errorMessage(err)) })}
                    >
                      {added ? '✓' : '+'}
                    </Button>
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function FreeOptionForm({ data, poll }: Props) {
  const toast = useToast()
  const add = useAddOptions(data.event.id)
  const saveCatalog = useSaveCatalogItem()
  // Da testo libero si salva in catalogo solo un piatto: giochi e film hanno campi obbligatori
  // (si aggiungono dalla pagina Catalogo).
  const catalogKind: CatalogKind | null = poll.kind === 'menu' ? 'dish' : null
  const [label, setLabel] = useState('')
  const [toCatalog, setToCatalog] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const text = label.trim()
    if (!text) return
    try {
      if (toCatalog && catalogKind) {
        const item = await saveCatalog.mutateAsync({ values: { kind: catalogKind, name: text } })
        await add.mutateAsync([optionFromCatalog(poll.id, item)])
      } else {
        await add.mutateAsync([{ poll_id: poll.id, label: text }])
      }
      setLabel('')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          aria-label="Nuova opzione in testo libero"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={120}
          placeholder={poll.kind === 'menu' ? 'Es. Cena messicana' : 'Opzione libera'}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
        />
        <Button type="submit" variant="secondary" disabled={!label.trim()} loading={add.isPending || saveCatalog.isPending}>
          Aggiungi
        </Button>
      </div>
      {catalogKind && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={toCatalog}
            onChange={(e) => setToCatalog(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-brand)]"
          />
          Salva anche nel catalogo
        </label>
      )}
    </form>
  )
}
