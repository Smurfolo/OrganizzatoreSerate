import { useState } from 'react'
import { Button, Card, cx } from '@/components/ui'
import { useToast } from '@/components/toast'
import { CONTRIBUTIONS_SECTION, POLL_KIND_LABEL } from '@/lib/labels'
import { errorMessage } from '@/lib/errors'
import { orderSections } from '@/lib/sections'
import type { Enums } from '@/lib/database.types'
import { useAddPoll, useUpdateEvent, type AdminEventData } from './api'
import { PollEditor } from './PollEditor'
import { SlotsEditor } from './SlotsEditor'

const POLL_KINDS: Enums<'poll_kind'>[] = ['menu', 'boardgame', 'switch', 'cinema', 'custom']

export function SectionsEditor({ data }: { data: AdminEventData }) {
  const toast = useToast()
  const { event } = data
  const updateEvent = useUpdateEvent(event.id)
  const addPoll = useAddPoll(event.id)
  const [open, setOpen] = useState<string | null>(null)

  const sections = orderSections(event.section_order, data.polls, event.contributions_enabled, true)
  const order = sections.map((s) => s.key)

  function move(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= order.length) return
    const next = [...order]
    ;[next[index], next[target]] = [next[target], next[index]]
    updateEvent.mutate({ section_order: next }, { onError: (err) => toast.error(errorMessage(err)) })
  }

  function add(kind: Enums<'poll_kind'>) {
    addPoll.mutate(
      { kind, sectionOrder: order, position: data.polls.length },
      {
        onSuccess: (poll) => setOpen(poll.id),
        onError: (err) => toast.error(errorMessage(err)),
      },
    )
  }

  const existingKinds = new Set(data.polls.map((p) => p.kind))

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="font-semibold">Sezioni</h2>
        <p className="text-sm text-muted">Ordine in cui gli ospiti le vedono. Tocca una sezione per modificarla.</p>
      </div>

      <ol className="flex flex-col gap-2">
        {sections.map((s, i) => {
          const isContrib = s.kind === 'contributions'
          const meta = isContrib ? CONTRIBUTIONS_SECTION : POLL_KIND_LABEL[s.poll.kind]
          const title = isContrib ? CONTRIBUTIONS_SECTION.label : s.poll.title
          const disabled = isContrib && !event.contributions_enabled
          const optionCount = isContrib ? data.slots.length : data.options.filter((o) => o.poll_id === s.key).length
          const expanded = open === s.key
          return (
            <li key={s.key} className={cx('rounded-2xl border bg-surface-2', expanded ? 'border-accent' : 'border-line')}>
              <div className="flex items-center gap-1 p-1.5">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : s.key)}
                  aria-expanded={expanded}
                  className={cx('flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left', disabled && 'opacity-50')}
                >
                  <span aria-hidden className="text-xl">
                    {meta.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{title}</span>
                    <span className="block text-xs text-muted">
                      {disabled
                        ? 'Disattivata'
                        : isContrib
                          ? `${optionCount} voci`
                          : `${optionCount} opzioni · ${s.poll.mode === 'single' ? 'scelta singola' : 'scelta multipla'}`}
                    </span>
                  </span>
                  <span aria-hidden className="text-muted">
                    {expanded ? '▴' : '▾'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label={`Sposta su ${title}`}
                  className="h-11 w-10 rounded-xl text-muted hover:bg-line/60 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === sections.length - 1}
                  aria-label={`Sposta giù ${title}`}
                  className="h-11 w-10 rounded-xl text-muted hover:bg-line/60 disabled:opacity-30"
                >
                  ↓
                </button>
              </div>

              {expanded && (
                <div className="border-t border-line p-3">
                  {s.kind === 'contributions' ? (
                    <div className="flex flex-col gap-4">
                      <label className="flex min-h-11 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={event.contributions_enabled}
                          onChange={(e) => updateEvent.mutate({ contributions_enabled: e.target.checked })}
                          className="h-5 w-5 accent-[var(--color-brand)]"
                        />
                        Mostra "chi porta cosa" agli ospiti
                      </label>
                      <SlotsEditor data={data} />
                    </div>
                  ) : (
                    <PollEditor data={data} poll={s.poll} sectionOrder={order} onDeleted={() => setOpen(null)} />
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <div>
        <p className="mb-2 text-sm font-medium text-muted">Aggiungi sezione</p>
        <div className="flex flex-wrap gap-2">
          {POLL_KINDS.map((k) => (
            <Button
              key={k}
              variant="secondary"
              className="text-sm"
              disabled={addPoll.isPending || (k !== 'custom' && existingKinds.has(k))}
              onClick={() => add(k)}
            >
              {POLL_KIND_LABEL[k].emoji} {POLL_KIND_LABEL[k].label}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  )
}
