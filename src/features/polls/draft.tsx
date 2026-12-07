import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { EventData, PollRow } from '@/features/event/api'

/**
 * Bozza dei voti: l'ospite sceglie liberamente e conferma tutto con "Salva".
 * La bozza vive in localStorage, così un ricaricamento non fa perdere le scelte.
 * null = nessuna modifica locale (vale lo stato salvato sul server).
 */
type Draft = Record<string, string[]> // pollId -> optionIds

type DraftApi = {
  isSelected: (pollId: string, optionId: string) => boolean
  selectedIds: (pollId: string) => string[]
  toggle: (poll: PollRow, optionId: string) => void
  removeOption: (optionId: string) => void
  /** id delle opzioni scelte, filtrati su quelle che esistono ancora */
  allSelected: () => string[]
  /** ci sono modifiche non ancora salvate */
  dirty: boolean
  /** l'ospite ha già salvato almeno una volta */
  submitted: boolean
  clear: () => void
}

const DraftContext = createContext<DraftApi | null>(null)

function serverDraft(data: EventData): Draft {
  const out: Draft = {}
  for (const v of data.votes) {
    if (v.participant_id !== data.me.id) continue
    ;(out[v.poll_id] ??= []).push(v.option_id)
  }
  return out
}

function sameDraft(a: Draft, b: Draft): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of keys) {
    const x = [...(a[k] ?? [])].sort()
    const y = [...(b[k] ?? [])].sort()
    if (x.length !== y.length || x.some((v, i) => v !== y[i])) return false
  }
  return true
}

function load(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

export function VoteDraftProvider({ data, children }: { data: EventData; children: ReactNode }) {
  const storageKey = `serata-draft:${data.event.id}:${data.me.id}`
  const fromServer = useMemo(() => serverDraft(data), [data])
  const [local, setLocal] = useState<Draft | null>(() => load(storageKey))

  const current = local ?? fromServer
  const existing = useMemo(() => new Set(data.options.map((o) => o.id)), [data.options])
  // Ref allo stato del server: gli aggiornamenti funzionali sotto non devono catturare valori vecchi
  const fromServerRef = useRef(fromServer)
  fromServerRef.current = fromServer

  /** Aggiorna la bozza (funzionale, quindi sicuro anche da callback asincrone) e la salva. */
  const update = useCallback(
    (fn: (base: Draft) => Draft | null) => {
      setLocal((prev) => {
        const next = fn(prev ?? fromServerRef.current)
        try {
          if (next) localStorage.setItem(storageKey, JSON.stringify(next))
          else localStorage.removeItem(storageKey)
        } catch {
          /* storage pieno o disabilitato: la bozza resta in memoria */
        }
        return next
      })
    },
    [storageKey],
  )

  const toggle = useCallback(
    (poll: PollRow, optionId: string) =>
      update((base) => {
        const sel = base[poll.id] ?? []
        const nextSel = sel.includes(optionId)
          ? sel.filter((id) => id !== optionId)
          : poll.mode === 'single'
            ? [optionId]
            : [...sel, optionId]
        return { ...base, [poll.id]: nextSel }
      }),
    [update],
  )

  const removeOption = useCallback(
    (optionId: string) =>
      update((base) => Object.fromEntries(Object.entries(base).map(([k, ids]) => [k, ids.filter((id) => id !== optionId)]))),
    [update],
  )

  const persist = useCallback((next: Draft | null) => update(() => next), [update])

  // Confronto solo opzioni ancora esistenti: un'opzione eliminata dall'admin non deve lasciare
  // la barra bloccata su "modifiche non salvate"
  const dirty =
    local !== null &&
    !sameDraft(
      Object.fromEntries(Object.entries(local).map(([k, ids]) => [k, ids.filter((id) => existing.has(id))])),
      fromServer,
    )
  const submitted = !!data.me.submitted_at

  const api = useMemo<DraftApi>(
    () => ({
      isSelected: (pollId, optionId) => (current[pollId] ?? []).includes(optionId),
      selectedIds: (pollId) => (current[pollId] ?? []).filter((id) => existing.has(id)),
      toggle,
      removeOption,
      allSelected: () => Object.values(current).flat().filter((id) => existing.has(id) && !id.startsWith('tmp-')),
      dirty,
      submitted,
      clear: () => persist(null),
    }),
    [current, existing, toggle, removeOption, dirty, submitted, persist],
  )

  // Avviso se si chiude la pagina con scelte non salvate
  useEffect(() => {
    if (!dirty) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  return <DraftContext.Provider value={api}>{children}</DraftContext.Provider>
}

export function useVoteDraft(): DraftApi {
  const ctx = useContext(DraftContext)
  if (!ctx) throw new Error('useVoteDraft must be used inside <VoteDraftProvider>')
  return ctx
}
