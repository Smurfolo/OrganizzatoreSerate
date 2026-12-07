import { z } from 'zod'
import type { Json } from '@/lib/database.types'

// Snapshot dei metadati utili su poll_options.metadata (e catalog_items.metadata, SPEC §5.4)
export const optionMetaSchema = z
  .object({
    kind: z.string().optional(),
    min_players: z.number().int().positive().optional(),
    max_players: z.number().int().positive().optional(),
    duration_min: z.number().int().positive().optional(),
    difficulty: z.number().int().min(1).max(5).optional(),
    year: z.number().int().optional(),
    seasons: z.number().int().positive().optional(),
    platform: z.string().optional(),
    cuisine: z.string().optional(),
    notes: z.string().optional(),
  })
  .partial()

export type OptionMeta = z.infer<typeof optionMetaSchema>

export function parseOptionMeta(raw: Json): OptionMeta {
  const parsed = optionMetaSchema.safeParse(raw)
  return parsed.success ? parsed.data : {}
}

/** Chip leggibili: 👥 2–4 · ⏱ 60′ · ★★☆☆☆ · 2019 · Netflix */
export function metaChips(meta: OptionMeta): string[] {
  const chips: string[] = []
  if (meta.min_players || meta.max_players) {
    const min = meta.min_players
    const max = meta.max_players
    chips.push(`👥 ${min && max ? (min === max ? `${min}` : `${min}–${max}`) : (min ?? max)}`)
  }
  if (meta.kind === 'movie') chips.push('🎬 Film')
  if (meta.kind === 'series') chips.push('📺 Serie')
  if (meta.duration_min) chips.push(`⏱ ${meta.duration_min}′`)
  if (meta.seasons) chips.push(`${meta.seasons} ${meta.seasons === 1 ? 'stagione' : 'stagioni'}`)
  if (meta.difficulty) chips.push('★'.repeat(meta.difficulty) + '☆'.repeat(5 - meta.difficulty))
  if (meta.year) chips.push(String(meta.year))
  if (meta.platform) chips.push(`📺 ${meta.platform}`)
  if (meta.cuisine) chips.push(meta.cuisine)
  return chips
}
