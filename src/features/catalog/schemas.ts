import { z } from 'zod'
import type { Enums, Json } from '@/lib/database.types'

export type CatalogKind = Enums<'catalog_kind'>
export const CATALOG_KINDS: CatalogKind[] = ['boardgame', 'switch_game', 'movie', 'series', 'dish']

// Campi specifici per kind (SPEC §5.4). I form lavorano con stringhe: le converto qui.
const intField = (min: number, max: number, required: boolean) => {
  const n = z.coerce.number({ error: 'Numero non valido' }).int('Numero intero').min(min, `Minimo ${min}`).max(max, `Massimo ${max}`)
  return required
    ? z.preprocess((v) => (v === '' || v == null ? undefined : v), n)
    : z.preprocess((v) => (v === '' || v == null ? undefined : v), n.optional())
}
const textField = z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().trim().max(80).optional())

const playersRefine = <T extends { min_players?: number; max_players?: number }>(v: T) =>
  v.min_players === undefined || v.max_players === undefined || v.min_players <= v.max_players

export const metadataSchemas = {
  boardgame: z
    .object({
      min_players: intField(1, 30, true),
      max_players: intField(1, 30, true),
      duration_min: intField(1, 600, true),
      difficulty: intField(1, 5, true),
    })
    .refine(playersRefine, { message: 'Il minimo di giocatori supera il massimo' }),
  switch_game: z
    .object({
      min_players: intField(1, 8, true),
      max_players: intField(1, 8, true),
      duration_min: intField(1, 600, false),
      difficulty: intField(1, 5, false),
    })
    .refine(playersRefine, { message: 'Il minimo di giocatori supera il massimo' }),
  movie: z.object({
    year: intField(1888, 2100, false),
    duration_min: intField(1, 600, false),
    platform: textField,
  }),
  series: z.object({
    year: intField(1900, 2100, false),
    seasons: intField(1, 100, false),
    platform: textField,
  }),
  dish: z.object({
    cuisine: textField,
  }),
} satisfies Record<CatalogKind, z.ZodType>

export type MetadataField = {
  key: string
  label: string
  type: 'int' | 'text' | 'difficulty'
  required?: boolean
}

export const METADATA_FIELDS: Record<CatalogKind, MetadataField[]> = {
  boardgame: [
    { key: 'min_players', label: 'Giocatori min', type: 'int', required: true },
    { key: 'max_players', label: 'Giocatori max', type: 'int', required: true },
    { key: 'duration_min', label: 'Durata (min)', type: 'int', required: true },
    { key: 'difficulty', label: 'Difficoltà', type: 'difficulty', required: true },
  ],
  switch_game: [
    { key: 'min_players', label: 'Giocatori min', type: 'int', required: true },
    { key: 'max_players', label: 'Giocatori max', type: 'int', required: true },
    { key: 'duration_min', label: 'Durata (min)', type: 'int' },
    { key: 'difficulty', label: 'Difficoltà', type: 'difficulty' },
  ],
  movie: [
    { key: 'year', label: 'Anno', type: 'int' },
    { key: 'duration_min', label: 'Durata (min)', type: 'int' },
    { key: 'platform', label: 'Piattaforma', type: 'text' },
  ],
  series: [
    { key: 'year', label: 'Anno', type: 'int' },
    { key: 'seasons', label: 'Stagioni', type: 'int' },
    { key: 'platform', label: 'Piattaforma', type: 'text' },
  ],
  dish: [{ key: 'cuisine', label: 'Cucina', type: 'text' }],
}

export const catalogItemSchema = z.object({
  kind: z.enum(CATALOG_KINDS as [CatalogKind, ...CatalogKind[]]),
  name: z.string().trim().min(1, 'Inserisci un nome').max(120, 'Massimo 120 caratteri'),
  image_url: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.url('URL immagine non valido').nullable(),
  ),
  notes: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(500).nullable()),
  tags: z.array(z.string().trim().min(1).max(30)).max(20),
  is_active: z.boolean(),
})

/** Valida i metadati del kind e restituisce un oggetto JSON pulito (senza campi vuoti). */
export function parseMetadata(kind: CatalogKind, raw: Record<string, string>) {
  const result = metadataSchemas[kind].safeParse(raw)
  if (!result.success) return { ok: false as const, error: result.error.issues[0]?.message ?? 'Dati non validi' }
  const clean: Record<string, Json> = {}
  for (const [k, v] of Object.entries(result.data)) if (v !== undefined) clean[k] = v as Json
  return { ok: true as const, data: clean }
}

export function parseTags(input: string): string[] {
  return [...new Set(input.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))]
}

/** Metadati del catalogo come stringhe per i campi del form. */
export function metadataToForm(metadata: Json): Record<string, string> {
  const out: Record<string, string> = {}
  if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
    for (const [k, v] of Object.entries(metadata)) if (v != null) out[k] = String(v)
  }
  return out
}
