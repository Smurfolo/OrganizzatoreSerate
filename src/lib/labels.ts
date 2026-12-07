import type { Enums } from './database.types'

export const POLL_KIND_LABEL: Record<Enums<'poll_kind'>, { emoji: string; label: string }> = {
  menu: { emoji: '🍽️', label: 'Menu' },
  boardgame: { emoji: '🎲', label: 'Giochi da tavolo' },
  switch: { emoji: '🎮', label: 'Switch' },
  cinema: { emoji: '🎬', label: 'Cinema' },
  custom: { emoji: '✳️', label: 'Sondaggio' },
}

export const CONTRIBUTIONS_SECTION = { emoji: '🧺', label: 'Chi porta cosa' } as const

export const CATEGORY_LABEL: Record<Enums<'contribution_category'>, { emoji: string; label: string }> = {
  antipasto: { emoji: '🥖', label: 'Antipasto' },
  primo: { emoji: '🍝', label: 'Primo' },
  secondo: { emoji: '🍖', label: 'Secondo' },
  contorno: { emoji: '🥗', label: 'Contorno' },
  dolce: { emoji: '🍰', label: 'Dolce' },
  bevande: { emoji: '🥤', label: 'Bevande' },
  vino: { emoji: '🍷', label: 'Vino' },
  altro: { emoji: '📦', label: 'Altro' },
}

export const STATUS_LABEL: Record<Enums<'event_status'>, string> = {
  draft: 'Bozza',
  open: 'Aperta',
  closed: 'Chiusa',
  archived: 'Archiviata',
}

export const CATALOG_KIND_LABEL: Record<Enums<'catalog_kind'>, { emoji: string; label: string }> = {
  boardgame: { emoji: '🎲', label: 'Gioco da tavolo' },
  switch_game: { emoji: '🎮', label: 'Gioco Switch' },
  movie: { emoji: '🎬', label: 'Film' },
  series: { emoji: '📺', label: 'Serie' },
  dish: { emoji: '🍽️', label: 'Cena / piatto' },
}
