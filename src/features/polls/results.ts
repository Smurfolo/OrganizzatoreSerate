import type { EventData, PollRow } from '@/features/event/api'

export type PollResults = {
  /** voti salvati per opzione (solo quelli che la RLS lascia vedere) */
  counts: Map<string, number>
  /** partecipanti distinti che hanno votato */
  voters: number
  canSeeResults: boolean
  /** opzioni vincenti, valorizzate solo a votazione chiusa */
  winners: Set<string>
}

/** Stessa logica di can_see_poll_results() lato SQL (SPEC §4.3 + salvataggio esplicito). */
export function canSeeResults(poll: PollRow, pollOpen: boolean, submitted: boolean): boolean {
  if (poll.visibility === 'always' || !pollOpen) return true
  if (poll.visibility === 'after_vote') return submitted
  return false
}

export function computeResults(data: EventData, poll: PollRow, pollOpen: boolean): PollResults {
  const votes = data.votes.filter((v) => v.poll_id === poll.id)
  const submitted = !!data.me.submitted_at || votes.some((v) => v.participant_id === data.me.id)

  const counts = new Map<string, number>()
  for (const v of votes) counts.set(v.option_id, (counts.get(v.option_id) ?? 0) + 1)
  const maxCount = Math.max(0, ...counts.values())

  const winners = new Set<string>()
  if (!pollOpen && maxCount > 0) {
    for (const [optionId, n] of counts) if (n === maxCount) winners.add(optionId)
  }

  return {
    counts,
    voters: new Set(votes.map((v) => v.participant_id)).size,
    canSeeResults: canSeeResults(poll, pollOpen, submitted),
    winners,
  }
}
