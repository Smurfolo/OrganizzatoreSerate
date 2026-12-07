import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { uuid } from '@/lib/id'
import { eventKeys, type EventData } from './api'

/**
 * Aggiornamento ottimistico della cache dell'evento (SPEC §9): applica `patch` subito e
 * restituisce una funzione di rollback da chiamare in caso di errore.
 */
export function useOptimisticEvent(code: string) {
  const queryClient = useQueryClient()

  const apply = useCallback(
    async (patch: (data: EventData) => EventData) => {
      const key = eventKeys.byCode(code)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<EventData | null>(key)
      if (previous) queryClient.setQueryData<EventData | null>(key, patch(previous))
      return () => queryClient.setQueryData(key, previous)
    },
    [queryClient, code],
  )

  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: eventKeys.byCode(code) }),
    [queryClient, code],
  )

  return { apply, refresh }
}

export function tempId(): string {
  return `tmp-${uuid()}`
}
