import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Tables } from '@/lib/database.types'

export type AdminEvent = Tables<'events'> & {
  participants_count: number
  people_count: number
  votes_count: number
}

export const adminKeys = {
  events: ['admin', 'events'] as const,
}

export function useAdminEvents() {
  return useQuery({
    queryKey: adminKeys.events,
    queryFn: async (): Promise<AdminEvent[]> => {
      const [events, stats] = await Promise.all([
        supabase.from('events').select('*').order('created_at', { ascending: false }),
        supabase.rpc('admin_event_stats'),
      ])
      if (events.error) throw events.error
      if (stats.error) throw stats.error
      const byId = new Map(stats.data.map((s) => [s.event_id, s]))
      return events.data.map((e) => ({
        ...e,
        participants_count: byId.get(e.id)?.participants_count ?? 0,
        people_count: byId.get(e.id)?.people_count ?? 0,
        votes_count: byId.get(e.id)?.votes_count ?? 0,
      }))
    },
  })
}
