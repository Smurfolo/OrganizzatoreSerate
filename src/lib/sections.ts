import type { Tables } from './database.types'

export const CONTRIBUTIONS_KEY = 'contributions'

export type Section<P = Tables<'polls'>> = { key: string; kind: 'contributions' } | { key: string; kind: 'poll'; poll: P }

/**
 * Ordine delle sezioni da events.section_order (id dei poll + 'contributions').
 * Poll non elencati vanno in coda per position; "chi porta cosa" in coda se manca.
 * Con includeDisabled l'admin vede anche "chi porta cosa" disattivato (per riordinarlo).
 */
export function orderSections<P extends { id: string; position: number }>(
  sectionOrder: string[],
  polls: P[],
  contributionsEnabled: boolean,
  includeDisabled = false,
): Section<P>[] {
  const byId = new Map(polls.map((p) => [p.id, p]))
  const showContributions = contributionsEnabled || includeDisabled
  const result: Section<P>[] = []
  const seen = new Set<string>()

  for (const key of sectionOrder) {
    if (seen.has(key)) continue
    seen.add(key)
    if (key === CONTRIBUTIONS_KEY) {
      if (showContributions) result.push({ key, kind: 'contributions' })
    } else {
      const poll = byId.get(key)
      if (poll) result.push({ key, kind: 'poll', poll })
    }
  }
  for (const poll of [...polls].sort((a, b) => a.position - b.position)) {
    if (!seen.has(poll.id)) result.push({ key: poll.id, kind: 'poll', poll })
  }
  if (showContributions && !seen.has(CONTRIBUTIONS_KEY)) result.push({ key: CONTRIBUTIONS_KEY, kind: 'contributions' })
  return result
}
