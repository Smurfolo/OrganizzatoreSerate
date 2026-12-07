import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Json } from '@/lib/database.types'
import { useOptimisticEvent, tempId } from '@/features/event/optimistic'
import { eventKeys, type PollOptionRow, type PollRow } from '@/features/event/api'

/**
 * Salva in blocco le scelte dell'ospite (submit_votes): sostituisce i suoi voti
 * nei sondaggi aperti e segna il partecipante come "ha salvato".
 */
export function useSubmitVotes(code: string, eventId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (optionIds: string[]) => {
      const { data, error } = await supabase.rpc('submit_votes', { p_event_id: eventId, p_option_ids: optionIds })
      if (error) throw error
      // Attendo il refetch: la RLS ora può mostrare i voti altrui (after_vote)
      await queryClient.invalidateQueries({ queryKey: eventKeys.byCode(code) })
      return data
    },
  })
}

export type ProposalInput = { label: string; metadata: Record<string, Json>; bring: boolean }

export function useProposeOption(code: string, poll: PollRow, meId: string) {
  const { apply, refresh } = useOptimisticEvent(code)
  return useMutation({
    mutationFn: async (input: ProposalInput) => {
      const { data, error } = await supabase
        .from('poll_options')
        .insert({
          poll_id: poll.id,
          label: input.label,
          metadata: input.metadata,
          proposed_by: meId,
          brought_by: input.bring ? meId : null,
        })
        .select('id')
        .single()
      if (error) throw error
      return data.id
    },
    onMutate: (input) => {
      const option: PollOptionRow = {
        id: tempId(),
        poll_id: poll.id,
        catalog_item_id: null,
        label: input.label,
        image_url: null,
        metadata: input.metadata,
        proposed_by: meId,
        brought_by: input.bring ? meId : null,
        created_at: new Date().toISOString(),
      }
      return apply((d) => ({ ...d, options: [...d.options, option] }))
    },
    onError: (_err, _vars, rollback) => rollback?.(),
    onSettled: () => refresh(),
  })
}

export function useDeleteOwnOption(code: string) {
  const { apply, refresh } = useOptimisticEvent(code)
  return useMutation({
    mutationFn: async (optionId: string) => {
      // Se la RLS blocca il delete non c'è errore ma nessuna riga: lo rilevo con select()
      const { data, error } = await supabase.from('poll_options').delete().eq('id', optionId).select('id')
      if (error) throw error
      if (!data.length) throw new Error('OPTION_HAS_VOTES')
    },
    onMutate: (optionId) =>
      apply((d) => ({
        ...d,
        options: d.options.filter((o) => o.id !== optionId),
        votes: d.votes.filter((v) => v.option_id !== optionId),
      })),
    onError: (_err, _vars, rollback) => rollback?.(),
    onSettled: () => refresh(),
  })
}
