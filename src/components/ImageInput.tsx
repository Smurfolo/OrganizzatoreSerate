import { useId, useRef, useState } from 'react'
import { uploadPublicImage, type Bucket } from '@/lib/storage'
import { errorMessage } from '@/lib/errors'
import { Button, Spinner } from './ui'

type Props = {
  label: string
  value: string | null
  onChange: (url: string | null) => void
  bucket: Bucket
  folder?: string
}

/** Immagine da upload su Storage oppure da URL esterno. */
export function ImageInput({ label, value, onChange, bucket, folder }: Props) {
  const id = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setUploading(true)
    try {
      onChange(await uploadPublicImage(bucket, file, folder))
    } catch (err) {
      setError(err instanceof Error && !('status' in err) ? err.message : errorMessage(err, 'Caricamento non riuscito.'))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-url`} className="text-sm font-medium text-muted">
        {label}
      </label>
      <div className="flex gap-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2">
          {uploading ? (
            <Spinner small />
          ) : value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden className="text-2xl text-muted">
              🖼️
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            id={`${id}-url`}
            type="url"
            inputMode="url"
            placeholder="https://… oppure carica"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value || null)}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1 text-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
              Carica…
            </Button>
            {value && (
              <Button type="button" variant="ghost" className="text-sm" onClick={() => onChange(null)}>
                Rimuovi
              </Button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </div>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}
