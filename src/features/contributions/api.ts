import { useMutation } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Enums } from '@/lib/database.types'
import { useOptimisticEvent, tempId } from '@/features/event/optimistic'
import type { ContributionRow, EventData, SlotRow } from '@/features/event/api'

function newContribution(
  data: EventData,
  fields: Pick<ContributionRow, 'slot_id' | 'category' | 'description'>,
): ContributionRow {
  return {
    id: tempId(),
    event_id: data.event.id,
    participant_id: data.me.id,
    created_at: new Date().toISOString(),
    ...fields,
  }
}

/** Prenota uno slot: controllo atomico lato server (claim_slot), ottimistico in UI. */
export function useClaimSlot(code: string) {
  const { apply, refresh } = useOptimisticEvent(code)
  return useMutation({
    mutationFn: async (slot: SlotRow) => {
      const { data, error } = await supabase.rpc('claim_slot', { p_slot_id: slot.id })
      if (error) throw error
      return data
    },
    onMutate: (slot) =>
      apply((d) => ({
        ...d,
        contributions: [...d.contributions, newContribution(d, { slot_id: slot.id, category: slot.category, description: null })],
      })),
    onError: (_err, _vars, rollback) => rollback?.(),
    onSettled: () => refresh(),
  })
}

/** Voce libera "Porto io…" (insert diretto, consentito dalla RLS se l'evento è aperto). */
export function useAddFreeContribution(code: string, eventId: string, meId: string) {
  const { apply, refresh } = useOptimisticEvent(code)
  return useMutation({
    mutationFn: async (input: { category: Enums<'contribution_category'>; description: string }) => {
      const { error } = await supabase.from('contributions').insert({
        event_id: eventId,
        participant_id: meId,
        category: input.category,
        description: input.description,
      })
      if (error) throw error
    },
    onMutate: (input) =>
      apply((d) => ({
        ...d,
        contributions: [...d.contributions, newContribution(d, { slot_id: null, ...input })],
      })),
    onError: (_err, _vars, rollback) => rollback?.(),
    onSettled: () => refresh(),
  })
}

export function useCancelContribution(code: string) {
  const { apply, refresh } = useOptimisticEvent(code)
  return useMutation({
    mutationFn: async (contributionId: string) => {
      const { data, error } = await supabase.from('contributions').delete().eq('id', contributionId).select('id')
      if (error) throw error
      if (!data.length) throw new Error('CONTRIBUTION_LOCKED')
    },
    onMutate: (contributionId) =>
      apply((d) => ({ ...d, contributions: d.contributions.filter((c) => c.id !== contributionId) })),
    onError: (_err, _vars, rollback) => rollback?.(),
    onSettled: () => refresh(),
  })
}
