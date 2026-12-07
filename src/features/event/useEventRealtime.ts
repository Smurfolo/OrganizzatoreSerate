import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uuid } from '@/lib/id'
import { eventKeys } from './api'

/**
 * Realtime (SPEC §8): ascolta i cambiamenti dell'evento e invalida la query.
 * - INSERT/UPDATE filtrati per event_id o per gli id dei poll dell'evento.
 * - I DELETE non sono filtrabili in Supabase Realtime: li ascolto senza filtro
 *   (con RLS il payload contiene solo la chiave primaria) e rileggo.
 * Fallback: refetchOnWindowFocus di React Query.
 */
export function useEventRealtime(code: string, eventId: string, pollIds: string[]) {
  const queryClient = useQueryClient()
  const pollKey = [...pollIds].sort().join(',')

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const invalidate = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        // Una mutation in corso rilegge comunque in onSettled: evito sfarfallii dell'ottimistico
        if (queryClient.isMutating() > 0) return
        queryClient.invalidateQueries({ queryKey: eventKeys.byCode(code) })
      }, 250)
    }

    const byEvent = `event_id=eq.${eventId}`
    const byPolls = pollKey ? `poll_id=in.(${pollKey})` : null
    const changes = ['INSERT', 'UPDATE'] as const

    // Nome unico per ogni iscrizione: removeChannel è asincrono e supabase.channel() restituirebbe
    // il canale vecchio (già sottoscritto) se il nome coincidesse → errore su .on() dopo subscribe().
    const channel = supabase.channel(`event:${eventId}:${uuid()}`)
    for (const ev of changes) {
      channel
        .on('postgres_changes', { event: ev, schema: 'public', table: 'contributions', filter: byEvent }, invalidate)
        .on('postgres_changes', { event: ev, schema: 'public', table: 'participants', filter: byEvent }, invalidate)
        .on('postgres_changes', { event: ev, schema: 'public', table: 'contribution_slots', filter: byEvent }, invalidate)
        .on('postgres_changes', { event: ev, schema: 'public', table: 'polls', filter: byEvent }, invalidate)
        .on('postgres_changes', { event: ev, schema: 'public', table: 'events', filter: `id=eq.${eventId}` }, invalidate)
      if (byPolls) {
        channel
          .on('postgres_changes', { event: ev, schema: 'public', table: 'votes', filter: byPolls }, invalidate)
          .on('postgres_changes', { event: ev, schema: 'public', table: 'poll_options', filter: byPolls }, invalidate)
      }
    }
    for (const table of ['contributions', 'votes', 'poll_options', 'contribution_slots', 'polls']) {
      channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, invalidate)
    }
    channel.subscribe()

    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [queryClient, code, eventId, pollKey])
}
