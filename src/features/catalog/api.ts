import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Tables, TablesInsert } from '@/lib/database.types'
import type { CatalogKind } from './schemas'

export type CatalogItem = Tables<'catalog_items'>

export const catalogKeys = {
  all: ['catalog'] as const,
  item: (id: string) => ['catalog', 'item', id] as const,
}

/** Tutto il catalogo: è piccolo (uso personale), filtri e ricerca lato client. */
export function useCatalog() {
  return useQuery({
    queryKey: catalogKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase.from('catalog_items').select('*').order('name')
      if (error) throw error
      return data
    },
  })
}

export function useCatalogItem(id: string | undefined) {
  return useQuery({
    queryKey: catalogKeys.item(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('catalog_items').select('*').eq('id', id!).single()
      if (error) throw error
      return data
    },
  })
}

export function useSaveCatalogItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id?: string; values: TablesInsert<'catalog_items'> }) => {
      const query = input.id
        ? supabase.from('catalog_items').update(input.values).eq('id', input.id)
        : supabase.from('catalog_items').insert(input.values)
      const { data, error } = await query.select('*').single()
      if (error) throw error
      return data
    },
    onSuccess: (item) => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all })
      queryClient.setQueryData(catalogKeys.item(item.id), item)
    },
  })
}

export function useDeleteCatalogItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('catalog_items').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
  })
}

// ---------- Filtri (catalogo e selettore opzioni dell'editor, SPEC §5.2-§5.4) ----------

export type CatalogFilters = {
  kinds: CatalogKind[] | 'all'
  search: string
  tag: string | null
  players: number | null
  maxDuration: number | null
  maxDifficulty: number | null
  includeArchived: boolean
  sort: 'name' | 'recent'
}

export const EMPTY_FILTERS: CatalogFilters = {
  kinds: 'all',
  search: '',
  tag: null,
  players: null,
  maxDuration: null,
  maxDifficulty: null,
  includeArchived: false,
  sort: 'name',
}

function num(meta: CatalogItem['metadata'], key: string): number | undefined {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return undefined
  const v = meta[key]
  return typeof v === 'number' ? v : undefined
}

export function filterCatalog(items: CatalogItem[], f: CatalogFilters): CatalogItem[] {
  const q = f.search.trim().toLowerCase()
  const out = items.filter((it) => {
    if (!f.includeArchived && !it.is_active) return false
    if (f.kinds !== 'all' && !f.kinds.includes(it.kind)) return false
    if (q && !it.name.toLowerCase().includes(q) && !it.tags.some((t) => t.includes(q))) return false
    if (f.tag && !it.tags.includes(f.tag)) return false
    if (f.players != null) {
      const min = num(it.metadata, 'min_players')
      const max = num(it.metadata, 'max_players')
      if ((min !== undefined && f.players < min) || (max !== undefined && f.players > max)) return false
    }
    if (f.maxDuration != null) {
      const d = num(it.metadata, 'duration_min')
      if (d !== undefined && d > f.maxDuration) return false
    }
    if (f.maxDifficulty != null) {
      const d = num(it.metadata, 'difficulty')
      if (d !== undefined && d > f.maxDifficulty) return false
    }
    return true
  })
  return f.sort === 'recent' ? out.sort((a, b) => b.created_at.localeCompare(a.created_at)) : out
}

export function allTags(items: CatalogItem[]): string[] {
  return [...new Set(items.flatMap((i) => i.tags))].sort()
}
