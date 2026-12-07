import type { ReactNode } from 'react'
import { cx } from '@/components/ui'
import { CATALOG_KIND_LABEL } from '@/lib/labels'
import type { CatalogFilters } from './api'
import type { CatalogKind } from './schemas'

type Props = {
  filters: CatalogFilters
  onChange: (next: CatalogFilters) => void
  /** kind selezionabili; se uno solo, niente chip di tipo */
  kinds: CatalogKind[]
  tags?: string[]
  showArchivedToggle?: boolean
  showSort?: boolean
  /** suggerimenti per il numero di giocatori (es. ospiti previsti, partecipanti reali) */
  playerPresets?: { label: string; value: number }[]
}

const isGame = (k: CatalogKind) => k === 'boardgame' || k === 'switch_game'
const isScreen = (k: CatalogKind) => k === 'movie' || k === 'series'

export function CatalogFilterBar({ filters, onChange, kinds, tags = [], showArchivedToggle, showSort, playerPresets = [] }: Props) {
  const set = (patch: Partial<CatalogFilters>) => onChange({ ...filters, ...patch })
  const activeKinds = filters.kinds === 'all' ? kinds : filters.kinds
  const games = activeKinds.some(isGame)
  const screen = activeKinds.some(isScreen)
  const withDuration = games || screen

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        aria-label="Cerca nel catalogo"
        placeholder="🔎 Cerca per nome o tag"
        value={filters.search}
        onChange={(e) => set({ search: e.target.value })}
        className="min-h-11 rounded-xl border border-line bg-surface px-3.5 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
      />

      {kinds.length > 1 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Tipo">
          <FilterChip active={filters.kinds === 'all'} onClick={() => set({ kinds: 'all' })}>
            Tutti
          </FilterChip>
          {kinds.map((k) => (
            <FilterChip
              key={k}
              active={filters.kinds !== 'all' && filters.kinds.length === 1 && filters.kinds[0] === k}
              onClick={() => set({ kinds: [k] })}
            >
              {CATALOG_KIND_LABEL[k].emoji} {CATALOG_KIND_LABEL[k].label}
            </FilterChip>
          ))}
        </div>
      )}

      {(games || withDuration) && (
        <div className="grid grid-cols-3 gap-2">
          {games && (
            <NumberFilter
              label="Giocatori"
              value={filters.players}
              onChange={(v) => set({ players: v })}
              placeholder="es. 6"
            />
          )}
          {withDuration && (
            <NumberFilter
              label="Durata max"
              value={filters.maxDuration}
              onChange={(v) => set({ maxDuration: v })}
              placeholder="min"
            />
          )}
          {games && (
            <label className="flex flex-col gap-1 text-xs text-muted">
              Difficoltà max
              <select
                value={filters.maxDifficulty ?? ''}
                onChange={(e) => set({ maxDifficulty: e.target.value ? Number(e.target.value) : null })}
                className="min-h-11 rounded-xl border border-line bg-surface px-2 text-ink"
              >
                <option value="">Qualsiasi</option>
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {'★'.repeat(d)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {games && playerPresets.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {playerPresets.map((p) => (
            <FilterChip key={p.label} active={filters.players === p.value} onClick={() => set({ players: p.value })}>
              👥 {p.label}: {p.value}
            </FilterChip>
          ))}
        </div>
      )}

      {tags.length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Tag">
          {tags.map((t) => (
            <FilterChip key={t} active={filters.tag === t} onClick={() => set({ tag: filters.tag === t ? null : t })}>
              #{t}
            </FilterChip>
          ))}
        </div>
      )}

      {(showArchivedToggle || showSort) && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          {showArchivedToggle && (
            <label className="flex min-h-11 items-center gap-2 text-muted">
              <input
                type="checkbox"
                checked={filters.includeArchived}
                onChange={(e) => set({ includeArchived: e.target.checked })}
                className="h-5 w-5 accent-[var(--color-brand)]"
              />
              Mostra archiviati
            </label>
          )}
          {showSort && (
            <label className="flex items-center gap-2 text-muted">
              Ordina
              <select
                value={filters.sort}
                onChange={(e) => set({ sort: e.target.value as CatalogFilters['sort'] })}
                className="min-h-11 rounded-xl border border-line bg-surface px-2 text-ink"
              >
                <option value="name">Nome</option>
                <option value="recent">Più recenti</option>
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'min-h-10 shrink-0 rounded-full border px-3 text-sm whitespace-nowrap',
        active ? 'border-brand bg-brand/15 text-ink' : 'border-line bg-surface-2 text-muted',
      )}
    >
      {children}
    </button>
  )
}

function NumberFilter({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <input
        inputMode="numeric"
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
          onChange(Number.isFinite(n) && n > 0 ? n : null)
        }}
        className="min-h-11 rounded-xl border border-line bg-surface px-2 text-ink placeholder:text-muted/50"
      />
    </label>
  )
}
