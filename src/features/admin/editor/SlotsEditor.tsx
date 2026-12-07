import { useState, type FormEvent } from 'react'
import { Button, EmptyState } from '@/components/ui'
import { useToast } from '@/components/toast'
import { CATEGORY_LABEL } from '@/lib/labels'
import { errorMessage } from '@/lib/errors'
import type { Enums, Tables } from '@/lib/database.types'
import { useAddSlot, useDeleteSlot, useUpdateSlot, type AdminEventData } from './api'

const CATEGORIES = Object.keys(CATEGORY_LABEL) as Enums<'contribution_category'>[]

export function SlotsEditor({ data }: { data: AdminEventData }) {
  const toast = useToast()
  const add = useAddSlot(data.event.id)
  const update = useUpdateSlot(data.event.id)
  const del = useDeleteSlot(data.event.id)

  const [category, setCategory] = useState<Enums<'contribution_category'>>('dolce')
  const [label, setLabel] = useState('')
  const [qty, setQty] = useState(1)

  const takenOf = (slotId: string) => data.contributions.filter((c) => c.slot_id === slotId).length
  const onError = (err: unknown) => toast.error(errorMessage(err))

  function submit(e: FormEvent) {
    e.preventDefault()
    const text = label.trim() || CATEGORY_LABEL[category].label
    add.mutate(
      { category, label: text.slice(0, 80), quantity_needed: qty, position: data.slots.length },
      { onSuccess: () => { setLabel(''); setQty(1) }, onError },
    )
  }

  function remove(slot: Tables<'contribution_slots'>) {
    const n = takenOf(slot.id)
    if (n > 0 && !window.confirm(`"${slot.label}" è già prenotato da ${n} persone: eliminarlo comunque?`)) return
    del.mutate(slot.id, { onError })
  }

  function swap(i: number, j: number) {
    if (!data.slots[i] || !data.slots[j]) return
    const next = [...data.slots]
    ;[next[i], next[j]] = [next[j], next[i]]
    // Rinumero tutto: le position potrebbero non essere consecutive
    next.forEach((slot, k) => {
      if (slot.position !== k) update.mutate({ id: slot.id, values: { position: k } }, { onError })
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">Cosa serve</h3>
      {data.slots.length === 0 ? (
        <EmptyState>Nessuna voce: gli ospiti potranno comunque scrivere "Porto io…".</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.slots.map((slot, i) => (
            <li key={slot.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2">
              <span aria-hidden className="text-xl">
                {CATEGORY_LABEL[slot.category].emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{slot.label}</p>
                <p className="text-xs text-muted">
                  {takenOf(slot.id)}/{slot.quantity_needed} prenotati
                </p>
              </div>
              <label className="sr-only" htmlFor={`qty-${slot.id}`}>
                Quantità per {slot.label}
              </label>
              <select
                id={`qty-${slot.id}`}
                value={slot.quantity_needed}
                onChange={(e) => update.mutate({ id: slot.id, values: { quantity_needed: Number(e.target.value) } }, { onError })}
                className="min-h-11 rounded-lg border border-line bg-surface-2 px-2"
              >
                {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
                  <option key={n} value={n}>
                    ×{n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => swap(i, i - 1)}
                disabled={i === 0}
                aria-label={`Sposta su ${slot.label}`}
                className="h-11 w-8 text-muted disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => remove(slot)}
                aria-label={`Elimina ${slot.label}`}
                className="h-11 w-9 rounded-lg text-muted hover:text-danger"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border border-dashed border-line p-3">
        <div className="flex gap-2">
          <select
            aria-label="Categoria"
            value={category}
            onChange={(e) => setCategory(e.target.value as Enums<'contribution_category'>)}
            className="min-h-11 rounded-xl border border-line bg-surface px-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c].emoji} {CATEGORY_LABEL[c].label}
              </option>
            ))}
          </select>
          <select
            aria-label="Quantità"
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
            className="min-h-11 rounded-xl border border-line bg-surface px-2"
          >
            {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
              <option key={n} value={n}>
                ×{n}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <input
            aria-label="Etichetta"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
            placeholder={`Es. ${category === 'vino' ? 'Vino rosso' : CATEGORY_LABEL[category].label}`}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <Button type="submit" variant="secondary" loading={add.isPending}>
            Aggiungi
          </Button>
        </div>
      </form>
    </div>
  )
}
