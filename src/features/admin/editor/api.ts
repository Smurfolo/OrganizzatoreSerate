import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Enums, Json, Tables, TablesInsert, TablesUpdate } from '@/lib/database.types'
import { adminKeys } from '../api'
import type { CatalogItem } from '@/features/catalog/api'
import type { CatalogKind } from '@/features/catalog/schemas'

export type AdminEventData = {
  event: Tables<'events'>
  polls: Tables<'polls'>[]
  options: Tables<'poll_options'>[]
  votes: Tables<'votes'>[]
  slots: Tables<'contribution_slots'>[]
  contributions: Tables<'contributions'>[]
  participants: Tables<'participants'>[]
}

export const editorKeys = {
  event: (id: string) => ['admin', 'event', id] as const,
}

export function useAdminEvent(id: string) {
  return useQuery({
    queryKey: editorKeys.event(id),
    queryFn: async (): Promise<AdminEventData> => {
      const [event, polls, slots, contributions, participants] = await Promise.all([
        supabase.from('events').select('*').eq('id', id).single(),
        supabase.from('polls').select('*').eq('event_id', id).order('position'),
        supabase.from('contribution_slots').select('*').eq('event_id', id).order('position'),
        supabase.from('contributions').select('*').eq('event_id', id).order('created_at'),
        supabase.from('participants').select('*').eq('event_id', id).order('created_at'),
      ])
      for (const r of [event, polls, slots, contributions, participants]) if (r.error) throw r.error
      const pollIds = polls.data!.map((p) => p.id)
      let options: Tables<'poll_options'>[] = []
      let votes: Tables<'votes'>[] = []
      if (pollIds.length) {
        const [o, v] = await Promise.all([
          supabase.from('poll_options').select('*').in('poll_id', pollIds).order('created_at'),
          supabase.from('votes').select('*').in('poll_id', pollIds),
        ])
        if (o.error) throw o.error
        if (v.error) throw v.error
        options = o.data
        votes = v.data
      }
      return {
        event: event.data!,
        polls: polls.data!,
        options,
        votes,
        slots: slots.data!,
        contributions: contributions.data!,
        participants: participants.data!,
      }
    },
  })
}

/** Mutation generica dell'editor: esegue `fn` e rilegge evento e dashboard. */
function useEditorMutation<V, R = void>(eventId: string, fn: (vars: V) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: editorKeys.event(eventId) })
      queryClient.invalidateQueries({ queryKey: adminKeys.events })
    },
  })
}

function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error
  return res.data
}

/** Come check, ma per select/single/rpc che devono restituire un valore. */
function must<T>(res: { data: T; error: unknown }): NonNullable<T> {
  if (res.error) throw res.error
  if (res.data == null) throw new Error('EMPTY_RESULT')
  return res.data
}

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (values: TablesInsert<'events'>) => {
      const { data: auth } = await supabase.auth.getUser()
      return must(
        await supabase
          .from('events')
          .insert({ ...values, created_by: auth.user?.id ?? null, section_order: ['contributions'] })
          .select('*')
          .single(),
      )
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.events }),
  })
}

export function useUpdateEvent(eventId: string) {
  return useEditorMutation(eventId, async (values: TablesUpdate<'events'>) => {
    check(await supabase.from('events').update(values).eq('id', eventId))
  })
}

export function useDeleteEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (eventId: string) => {
      check(await supabase.from('events').delete().eq('id', eventId))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.events }),
  })
}

export function useRegenerateCode(eventId: string) {
  return useEditorMutation(eventId, async () => must(await supabase.rpc('regenerate_event_code', { p_event_id: eventId })))
}

// ---------- Sondaggi ----------

export const DEFAULT_POLL: Record<Enums<'poll_kind'>, { title: string; info_note: string | null }> = {
  menu: { title: 'Che cena facciamo?', info_note: null },
  boardgame: { title: 'Giochi da tavolo', info_note: null },
  switch: { title: 'Switch', info_note: '4 controller già disponibili 🎮' },
  cinema: { title: 'Film o serie', info_note: null },
  custom: { title: 'Sondaggio', info_note: null },
}

export function useAddPoll(eventId: string) {
  return useEditorMutation(eventId, async (vars: { kind: Enums<'poll_kind'>; sectionOrder: string[]; position: number }) => {
    const poll = must(
      await supabase
        .from('polls')
        .insert({ event_id: eventId, kind: vars.kind, position: vars.position, ...DEFAULT_POLL[vars.kind] })
        .select('*')
        .single(),
    )
    check(await supabase.from('events').update({ section_order: [...vars.sectionOrder, poll.id] }).eq('id', eventId))
    return poll
  })
}

export function useUpdatePoll(eventId: string) {
  return useEditorMutation(eventId, async (vars: { id: string; values: TablesUpdate<'polls'> }) => {
    check(await supabase.from('polls').update(vars.values).eq('id', vars.id))
  })
}

export function useDeletePoll(eventId: string) {
  return useEditorMutation(eventId, async (vars: { id: string; sectionOrder: string[] }) => {
    check(await supabase.from('polls').delete().eq('id', vars.id))
    check(
      await supabase
        .from('events')
        .update({ section_order: vars.sectionOrder.filter((k) => k !== vars.id) })
        .eq('id', eventId),
    )
  })
}

// ---------- Opzioni ----------

/** Snapshot dei campi utili del catalogo sull'opzione (SPEC §6: label/metadata denormalizzati). */
export function optionFromCatalog(pollId: string, item: CatalogItem): TablesInsert<'poll_options'> {
  const base = item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata) ? item.metadata : {}
  const metadata: Record<string, Json | undefined> = { ...base, kind: item.kind }
  if (item.notes) metadata.notes = item.notes
  return {
    poll_id: pollId,
    catalog_item_id: item.id,
    label: item.name,
    image_url: item.image_url,
    metadata: metadata as Json,
  }
}

export function useAddOptions(eventId: string) {
  return useEditorMutation(eventId, async (rows: TablesInsert<'poll_options'>[]) => {
    if (rows.length) check(await supabase.from('poll_options').insert(rows))
  })
}

export function useDeleteOption(eventId: string) {
  return useEditorMutation(eventId, async (optionId: string) => {
    check(await supabase.from('poll_options').delete().eq('id', optionId))
  })
}

/** "Promuovi in catalogo" un'opzione proposta da un ospite (SPEC §5.4). */
export function usePromoteOption(eventId: string) {
  const queryClient = useQueryClient()
  return useEditorMutation(eventId, async (vars: { option: Tables<'poll_options'>; kind: CatalogKind }) => {
    const raw = vars.option.metadata && typeof vars.option.metadata === 'object' && !Array.isArray(vars.option.metadata)
      ? { ...vars.option.metadata }
      : {}
    delete raw.kind
    const notes = typeof raw.notes === 'string' ? raw.notes : null
    delete raw.notes
    const item = must(
      await supabase
        .from('catalog_items')
        .insert({ kind: vars.kind, name: vars.option.label, image_url: vars.option.image_url, notes, metadata: raw as Json })
        .select('id')
        .single(),
    )
    check(await supabase.from('poll_options').update({ catalog_item_id: item.id }).eq('id', vars.option.id))
    queryClient.invalidateQueries({ queryKey: ['catalog'] })
  })
}

// ---------- Chi porta cosa ----------

export function useAddSlot(eventId: string) {
  return useEditorMutation(eventId, async (values: Omit<TablesInsert<'contribution_slots'>, 'event_id'>) => {
    check(await supabase.from('contribution_slots').insert({ ...values, event_id: eventId }))
  })
}

export function useUpdateSlot(eventId: string) {
  return useEditorMutation(eventId, async (vars: { id: string; values: TablesUpdate<'contribution_slots'> }) => {
    check(await supabase.from('contribution_slots').update(vars.values).eq('id', vars.id))
  })
}

export function useDeleteSlot(eventId: string) {
  return useEditorMutation(eventId, async (id: string) => {
    check(await supabase.from('contribution_slots').delete().eq('id', id))
  })
}

/** Catalog kind associati a un tipo di sondaggio. */
export const POLL_CATALOG_KINDS: Record<Enums<'poll_kind'>, CatalogKind[]> = {
  menu: ['dish'],
  boardgame: ['boardgame'],
  switch: ['switch_game'],
  cinema: ['movie', 'series'],
  custom: ['boardgame', 'switch_game', 'movie', 'series', 'dish'],
}
