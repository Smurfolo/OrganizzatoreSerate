import { useState, type FormEvent } from 'react'
import { Button, ErrorBox, TextArea, TextField, cx } from '@/components/ui'
import { ImageInput } from '@/components/ImageInput'
import { CATALOG_KIND_LABEL } from '@/lib/labels'
import { errorMessage } from '@/lib/errors'
import { useSaveCatalogItem, type CatalogItem } from './api'
import {
  CATALOG_KINDS,
  METADATA_FIELDS,
  catalogItemSchema,
  metadataToForm,
  parseMetadata,
  parseTags,
  type CatalogKind,
} from './schemas'

type Props = {
  item?: CatalogItem
  defaultKind?: CatalogKind
  /** limita i kind selezionabili (es. dal selettore del sondaggio cinema) */
  allowedKinds?: CatalogKind[]
  initialName?: string
  onSaved: (item: CatalogItem) => void
  onCancel?: () => void
}

export function CatalogItemForm({ item, defaultKind = 'boardgame', allowedKinds = CATALOG_KINDS, initialName, onSaved, onCancel }: Props) {
  const save = useSaveCatalogItem()
  const [kind, setKind] = useState<CatalogKind>(item?.kind ?? (allowedKinds.includes(defaultKind) ? defaultKind : allowedKinds[0]))
  const [name, setName] = useState(item?.name ?? initialName ?? '')
  const [imageUrl, setImageUrl] = useState<string | null>(item?.image_url ?? null)
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [tags, setTags] = useState(item?.tags.join(', ') ?? '')
  const [isActive, setIsActive] = useState(item?.is_active ?? true)
  const [meta, setMeta] = useState<Record<string, string>>(() => metadataToForm(item?.metadata ?? {}))
  const [error, setError] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    const base = catalogItemSchema.safeParse({ kind, name, image_url: imageUrl, notes, tags: parseTags(tags), is_active: isActive })
    if (!base.success) {
      setError(base.error.issues[0]?.message ?? 'Dati non validi')
      return
    }
    const metadata = parseMetadata(kind, meta)
    if (!metadata.ok) {
      setError(metadata.error)
      return
    }
    setError(null)
    save.mutate(
      { id: item?.id, values: { ...base.data, metadata: metadata.data } },
      { onSuccess: onSaved, onError: (err) => setError(errorMessage(err)) },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      {!item && allowedKinds.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-muted">Tipo</legend>
          <div className="flex flex-wrap gap-2">
            {allowedKinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cx(
                  'min-h-10 rounded-full border px-3 text-sm',
                  kind === k ? 'border-brand bg-brand/15 text-ink' : 'border-line bg-surface-2 text-muted',
                )}
              >
                {CATALOG_KIND_LABEL[k].emoji} {CATALOG_KIND_LABEL[k].label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus={!item} />

      <div className="grid grid-cols-2 gap-3">
        {METADATA_FIELDS[kind].map((f) =>
          f.type === 'difficulty' ? (
            <label key={f.key} className="flex flex-col gap-1.5 text-sm font-medium text-muted">
              {f.label}
              {!f.required && ' (facoltativa)'}
              <select
                value={meta[f.key] ?? ''}
                onChange={(e) => setMeta((m) => ({ ...m, [f.key]: e.target.value }))}
                className="min-h-11 rounded-xl border border-line bg-surface px-3 text-ink"
              >
                <option value="">—</option>
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {'★'.repeat(d)}
                    {'☆'.repeat(5 - d)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <TextField
              key={f.key}
              label={f.required ? f.label : `${f.label} (facolt.)`}
              inputMode={f.type === 'int' ? 'numeric' : 'text'}
              value={meta[f.key] ?? ''}
              onChange={(e) => setMeta((m) => ({ ...m, [f.key]: e.target.value }))}
            />
          ),
        )}
      </div>

      <ImageInput label="Immagine" value={imageUrl} onChange={setImageUrl} bucket="catalog-images" folder={kind} />
      <TextArea label="Note" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
      <TextField label="Tag (separati da virgola)" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="party, coop" />

      {item && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-5 w-5 accent-[var(--color-brand)]"
          />
          Attivo (deseleziona per archiviarlo)
        </label>
      )}

      {error && <ErrorBox>{error}</ErrorBox>}

      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" className="flex-1" onClick={onCancel}>
            Annulla
          </Button>
        )}
        <Button type="submit" className="flex-1" loading={save.isPending}>
          {item ? 'Salva' : 'Aggiungi al catalogo'}
        </Button>
      </div>
    </form>
  )
}
