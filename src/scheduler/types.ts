import type { Card, FsrsVersion, Rating, ReviewLog } from '@/db/types'

/** A review log before it is stored: the caller adds the id and answer time. */
export type ReviewLogDraft = Omit<ReviewLog, 'id' | 'durationMs'>

export interface ScheduleResult {
  card: Card
  log: ReviewLogDraft
}

export interface PreviewOutcome extends ScheduleResult {
  /** Time from `now` until the card is due again, for the answer-button labels. */
  intervalMs: number
}

/**
 * Ebbflow's only door to ts-fsrs. Pure: no database, no clock (`now` is passed in, as epoch
 * ms), and inputs are never mutated.
 */
export interface Scheduler {
  readonly version: FsrsVersion
  /** All four outcomes, used to label the answer buttons. */
  preview(card: Card, now: number): Record<Rating, PreviewOutcome>
  /** Apply one rating. */
  review(card: Card, rating: Rating, now: number): ScheduleResult
  /** Probability of recall at `now`, from 0 to 1; 0 for cards never reviewed. */
  retrievability(card: Card, now: number): number
}
