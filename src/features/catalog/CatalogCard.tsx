import type { ReactNode } from 'react'
import { Chip, cx } from '@/components/ui'
import { CATALOG_KIND_LABEL } from '@/lib/labels'
import { metaChips, parseOptionMeta } from '@/features/polls/meta'
import type { CatalogItem } from './api'

/** Riga compatta di un elemento del catalogo, con azione a destra. */
export function CatalogCard({ item, action, dimmed }: { item: CatalogItem; action?: ReactNode; dimmed?: boolean }) {
  const kind = CATALOG_KIND_LABEL[item.kind]
  const chips = metaChips(parseOptionMeta(item.metadata))
  return (
    <div className={cx('flex items-center gap-3 rounded-2xl border border-line bg-surface p-3', dimmed && 'opacity-60')}>
      {item.image_url ? (
        <img src={item.image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl bg-surface-2 object-cover" />
      ) : (
        <div aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-2xl">
          {kind.emoji}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {item.name}
          {!item.is_active && <span className="ml-2 text-xs font-normal text-muted">(archiviato)</span>}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Chip>{kind.label}</Chip>
          {chips.map((c) => (
            <Chip key={c}>{c}</Chip>
          ))}
        </div>
      </div>
      {action}
    </div>
  )
}
