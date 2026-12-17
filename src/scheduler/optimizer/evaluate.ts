import type { Card } from '@/db/types'
import { Rating } from '@/db/types'
import { newCardMemory } from '@/scheduler/defaults'
import type { Scheduler } from '@/scheduler/types'
import type { CardHistory } from './history'

const DAY_MS = 86_400_000

/** How well a scheduler's predictions of recall matched what actually happened. */
export interface Fit {
  /** Answers predicted: those on a later day than the card's previous answer. */
  count: number
  /** Mean log loss: lower is better. What the optimiser compares. */
  logLoss: number
}

/**
 * The average chance the predictions gave to what really happened (remembered or not), as a
 * geometric mean from 0 to 1: higher is better. The same comparison as log loss, in a form
 * a person can read.
 */
export const predictionScore = (fit: Fit): number => Math.exp(-fit.logLoss)

const EPSILON = 1e-4

/**
 * Replays each card's answers through `scheduler` from a new card, predicting before every
 * answer on a later day whether the card would be remembered (any rating but Again).
 * `minuteOffset` sets where days start, as for the trainer (see `minuteOffset`).
 */
export function evaluate(
  scheduler: Scheduler,
  histories: readonly CardHistory[],
  minuteOffset: number,
): Fit {
  const day = (time: number) => Math.floor((time + minuteOffset * 60_000) / DAY_MS)
  let count = 0
  let loss = 0

  for (const history of histories) {
    const first = history[0]
    if (!first) continue
    let card: Card = {
      ...newCardMemory(first.reviewedAt),
      id: first.cardId,
      noteId: first.noteId,
      deckId: first.deckId,
      ordinal: 0,
      reps: 0,
      lapses: 0,
      suspended: false,
      createdAt: first.reviewedAt,
      updatedAt: first.reviewedAt,
    }
    for (const log of history) {
      if (card.lastReview !== null && day(log.reviewedAt) > day(card.lastReview)) {
        const p = Math.min(
          1 - EPSILON,
          Math.max(EPSILON, scheduler.retrievability(card, log.reviewedAt)),
        )
        const remembered = log.rating === Rating.Again ? 0 : 1
        loss -= remembered ? Math.log(p) : Math.log(1 - p)
        count++
      }
      card = scheduler.review(card, log.rating, log.reviewedAt).card
    }
  }

  return { count, logLoss: count === 0 ? Number.NaN : loss / count }
}
