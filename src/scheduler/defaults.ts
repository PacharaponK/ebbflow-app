import type { CardMemory, DeckConfig } from '@/db/types'
import { CardState } from '@/db/types'

export const DEFAULT_DECK_CONFIG: Omit<DeckConfig, 'id' | 'updatedAt'> = {
  name: 'ค่าเริ่มต้น',
  newPerDay: 20,
  reviewsPerDay: 200,
  newCardOrder: 'sequential',
  reviewCardOrder: 'due',
  fsrsVersion: 'FSRS-7',
  desiredRetention: 0.9,
  maximumInterval: 36_500,
  learningSteps: ['1m', '10m'],
  relearningSteps: ['10m'],
  allowModelOverride: true,
  autoplayAudio: true,
  enableFuzz: true,
  weights: null,
}

/** Memory state for a card that has never been reviewed. */
export function newCardMemory(now: number): CardMemory {
  return {
    due: now,
    lastReview: null,
    stability: 0,
    difficulty: 0,
    state: CardState.New,
    scheduleStatus: 'new',
    scheduledDays: 0,
    learningStep: 0,
  }
}

/** Learning cards due within this window are shown now rather than making the user wait. */
export const LEARN_AHEAD_MS = 20 * 60 * 1000

/** Hour (local time) at which a new learning day begins, as in Anki. */
export const DEFAULT_ROLLOVER_HOUR = 4
