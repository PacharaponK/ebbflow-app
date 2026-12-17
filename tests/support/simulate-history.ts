// A simulated learner for testing the optimiser: cards are scheduled by the app's real
// scheduler, but whether each one is remembered follows a "true" FSRS-6 memory with other
// weights than the defaults. Weights trained on the result should predict it better than
// the defaults do.

import {
  FSRS6_MODEL_BOUNDS,
  FSRS6Algorithm,
  FSRS6_DEFAULT_WEIGHTS,
} from 'ts-fsrs/models/fsrs-6'
import type { Card, DeckConfig, ReviewLog } from '@/db/types'
import { Rating } from '@/db/types'
import { DEFAULT_DECK_CONFIG, newCardMemory } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'

const DAY = 86_400_000
const MINUTE = 60_000

/**
 * A learner who forgets faster than FSRS assumes at first, but whose memories then grow
 * steadier with each review.
 */
export const TRUE_WEIGHTS: readonly number[] = FSRS6_DEFAULT_WEIGHTS.map((w, i) => {
  if (i <= 3) return w * 0.35 // first stabilities
  if (i === 8) return w * 1.25 // how much a recall raises stability
  if (i === 11) return w * 0.8 // stability after a lapse
  return w
})

/** Deterministic random numbers in [0, 1). */
export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface SimulatedHistory {
  cards: Card[]
  logs: ReviewLog[]
}

export async function simulateHistory({
  deckId,
  start,
  days = 150,
  newPerDay = 12,
  totalCards = 400,
  seed = 1,
  config = DEFAULT_DECK_CONFIG,
  trueWeights = TRUE_WEIGHTS,
}: {
  deckId: string
  /** Midnight, local time, of the first day. */
  start: number
  days?: number
  newPerDay?: number
  totalCards?: number
  seed?: number
  config?: Omit<DeckConfig, 'id' | 'updatedAt'>
  trueWeights?: readonly number[]
}): Promise<SimulatedHistory> {
  const rand = random(seed)
  const scheduler = await createScheduler({ ...config, enableFuzz: false })
  const truth = new FSRS6Algorithm([...trueWeights], true, FSRS6_MODEL_BOUNDS)
  const cards: Card[] = []
  const memory = new Map<string, { stability: number; difficulty: number; at: number }>()
  const logs: ReviewLog[] = []
  let logNumber = 0

  for (let day = 0; day < days; day++) {
    // Study from 9:00, going on while cards come due (learning steps), until 21:00.
    let now = start + day * DAY + 9 * 60 * MINUTE
    const end = start + day * DAY + 21 * 60 * MINUTE
    for (let i = 0; i < newPerDay && cards.length < totalCards; i++) {
      const n = cards.length
      cards.push({
        ...newCardMemory(now),
        id: `sim-card-${n}`,
        noteId: `sim-note-${n}`,
        deckId,
        ordinal: 0,
        reps: 0,
        lapses: 0,
        suspended: false,
        createdAt: now,
        updatedAt: now,
      })
    }
    while (now < end) {
      const due = cards.filter((card) => card.due <= now)
      if (due.length === 0) {
        const next = Math.min(...cards.map((card) => card.due))
        if (next >= end) break
        now = next
        continue
      }
      for (const card of due) {
        const known = memory.get(card.id)
        let rating: Rating
        if (!known) {
          const r = rand()
          rating =
            r < 0.25
              ? Rating.Again
              : r < 0.35
                ? Rating.Hard
                : r < 0.9
                  ? Rating.Good
                  : Rating.Easy
        } else {
          const recall = truth.forgetting_curve((now - known.at) / DAY, known.stability)
          if (rand() >= recall) rating = Rating.Again
          else {
            const r = rand()
            rating = r < 0.1 ? Rating.Hard : r < 0.92 ? Rating.Good : Rating.Easy
          }
        }
        const elapsedDays = known ? Math.floor(now / DAY) - Math.floor(known.at / DAY) : 0
        const next = truth.next_state(known ?? null, elapsedDays, rating)
        memory.set(card.id, { ...next, at: now })

        const result = scheduler.review(card, rating, now)
        cards[cards.indexOf(card)] = result.card
        logs.push({ ...result.log, id: `sim-log-${logNumber++}`, durationMs: 6000 })
        now += 8000 + Math.floor(rand() * 8000)
      }
    }
  }
  return { cards, logs }
}
