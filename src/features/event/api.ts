import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/app/auth'
import type { Tables } from '@/lib/database.types'

export type EventRow = Tables<'events'>
export type ParticipantRow = Tables<'participants'>
export type PollRow = Tables<'polls'>
export type PollOptionRow = Tables<'poll_options'>
export type SlotRow = Tables<'contribution_slots'>
export type ContributionRow = Tables<'contributions'>
export type VoteRow = Tables<'votes'>

export const eventKeys = {
  myEvents: (uid: string | undefined) => ['my-events', uid] as const,
  peek: (code: string) => ['peek', code] as const,
  byCode: (code: string) => ['event', 'code', code] as const,
}

/** Eventi aperti in cui questo dispositivo è già entrato (scorciatoie in home, SPEC §4.1). */
export function useMyEvents() {
  const { user } = useAuth()
  return useQuery({
    queryKey: eventKeys.myEvents(user?.id),
    enabled: !!user,
    queryFn: async () => {
      const { data: parts, error } = await supabase
        .from('participants')
        .select('event_id, display_name')
        .eq('user_id', user!.id)
      if (error) throw error
      if (!parts.length) return []
      const { data: events, error: evErr } = await supabase
        .from('events')
        .select('id, code, title, date_label, status, voting_deadline')
        .in('id', parts.map((p) => p.event_id))
        .eq('status', 'open')
        .order('voting_deadline', { ascending: true, nullsFirst: false })
      if (evErr) throw evErr
      return events.map((e) => ({ ...e, display_name: parts.find((p) => p.event_id === e.id)?.display_name ?? '' }))
    },
  })
}

/** Titolo e stato a partire dal codice, prima di entrare. Errori: INVALID_CODE, EVENT_UNAVAILABLE. */
export function usePeekEvent(code: string) {
  return useQuery({
    queryKey: eventKeys.peek(code),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('peek_event', { p_code: code })
      if (error) throw error
      if (!data?.length) throw new Error('INVALID_CODE')
      return data[0]
    },
  })
}

/**
 * Dati completi dell'evento per un partecipante. Restituisce null se l'utente non è ancora
 * entrato (la RLS nasconde l'evento a chi non è partecipante).
 */
export function useEventData(code: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: eventKeys.byCode(code),
    enabled: !!user,
    queryFn: async () => {
      const { data: event, error } = await supabase.from('events').select('*').eq('code', code).maybeSingle()
      if (error) throw error
      if (!event) return null

      const [me, participants, polls, slots, contributions] = await Promise.all([
        supabase.from('participants').select('*').eq('event_id', event.id).eq('user_id', user!.id).maybeSingle(),
        supabase.from('participants').select('*').eq('event_id', event.id).order('created_at'),
        supabase.from('polls').select('*').eq('event_id', event.id).order('position'),
        supabase.from('contribution_slots').select('*').eq('event_id', event.id).order('position'),
        supabase.from('contributions').select('*').eq('event_id', event.id).order('created_at'),
      ])
      for (const r of [me, participants, polls, slots, contributions]) if (r.error) throw r.error
      if (!me.data) return null

      const pollIds = polls.data!.map((p) => p.id)
      let options: PollOptionRow[] = []
      let votes: VoteRow[] = []
      if (pollIds.length) {
        // La RLS restituisce solo i voti visibili: i propri + quelli dei poll con risultati visibili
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
        event,
        me: me.data,
        participants: participants.data!,
        polls: polls.data!,
        options,
        votes,
        slots: slots.data!,
        contributions: contributions.data!,
      }
    },
  })
}

export type EventData = NonNullable<ReturnType<typeof useEventData>['data']>

export function useJoinEvent(code: string) {
  const queryClient = useQueryClient()
  const { ensureSession } = useAuth()
  return useMutation({
    mutationFn: async (input: { name: string; plusOnes: number; plusOneNames: string[] }) => {
      await ensureSession()
      const { data, error } = await supabase.rpc('join_event', {
        p_code: code,
        p_name: input.name,
        p_plus_ones: input.plusOnes,
        p_plus_one_names: input.plusOneNames,
      })
      if (error) throw error
      return data[0]
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eventKeys.byCode(code) })
      queryClient.invalidateQueries({ queryKey: ['my-events'] })
    },
  })
}
