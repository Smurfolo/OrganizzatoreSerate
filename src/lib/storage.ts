import { supabase } from './supabase'
import { uuid } from './id'

export type Bucket = 'catalog-images' | 'poster-assets'

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']

/** Carica un'immagine in un bucket pubblico e restituisce l'URL pubblico (scrittura solo admin, RLS). */
export async function uploadPublicImage(bucket: Bucket, file: File, folder = ''): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error('Formato non supportato: usa PNG, JPG, WebP, GIF o SVG.')
  if (file.size > MAX_BYTES) throw new Error('Immagine troppo grande (massimo 5 MB).')

  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
  const path = `${folder ? `${folder}/` : ''}${uuid()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
