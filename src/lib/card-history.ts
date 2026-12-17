import { type Card, CardState, type ReviewLog } from '@/db/types'
import { type ReviewKind, reviewKind } from './stats'

export interface HistoryEntry {
  log: ReviewLog
  /** Where the card stood when it was answered. */
  kind: ReviewKind
  /**
   * How long the answer put the card away for: until it was next due. Null when that is
   * unknown, such as when the card was later reset to new.
   */
  intervalMs: number | null
}

/** One card's answers, newest first. */
export function cardHistory(card: Card, logs: readonly ReviewLog[]): HistoryEntry[] {
  const sorted = logs
    .filter((log) => log.cardId === card.id)
    .toSorted((a, b) => a.reviewedAt - b.reviewedAt)
  return sorted
    .map((log, i) => {
      const next = sorted[i + 1]
      let due: number | null
      if (next) due = next.before.state === CardState.New ? null : next.before.due
      else due = card.state === CardState.New ? null : card.due
      return {
        log,
        kind: reviewKind(log),
        intervalMs: due === null ? null : Math.max(0, due - log.reviewedAt),
      }
    })
    .toReversed()
}

export interface CardSummary {
  answers: number
  firstReview: number | null
  lastReview: number | null
  totalMs: number
  /** Mean time to answer; null before the first answer. */
  meanMs: number | null
}

export function cardSummary(history: readonly HistoryEntry[]): CardSummary {
  const totalMs = history.reduce((sum, entry) => sum + entry.log.durationMs, 0)
  return {
    answers: history.length,
    firstReview: history.at(-1)?.log.reviewedAt ?? null,
    lastReview: history[0]?.log.reviewedAt ?? null,
    totalMs,
    meanMs: history.length === 0 ? null : totalMs / history.length,
  }
}
