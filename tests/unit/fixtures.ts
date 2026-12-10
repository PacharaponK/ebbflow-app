import type { Card, ReviewLog } from '@/db/types'
import { CardState, Rating } from '@/db/types'
import { newCardMemory } from '@/scheduler/defaults'

let seq = 0

export function makeCard(overrides: Partial<Card> = {}): Card {
  const id = overrides.id ?? `card-${++seq}`
  const createdAt = overrides.createdAt ?? 0
  return {
    ...newCardMemory(createdAt),
    id,
    noteId: `note-of-${id}`,
    deckId: 'deck-1',
    ordinal: 0,
    reps: 0,
    lapses: 0,
    suspended: false,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  }
}

/** A card in the Review state, due at `due`. */
export function makeReviewCard(due: number, overrides: Partial<Card> = {}): Card {
  return makeCard({
    state: CardState.Review,
    scheduleStatus: 'review',
    due,
    lastReview: due - 5 * 86_400_000,
    stability: 5,
    stabilityFast: 5,
    difficulty: 5,
    scheduledDays: 5,
    reps: 3,
    ...overrides,
  })
}

/** A log for answering `card` at `reviewedAt`, recording the card's state beforehand. */
export function makeLog(
  card: Card,
  reviewedAt: number,
  rating: Rating = Rating.Good,
): ReviewLog {
  return {
    id: `log-${++seq}`,
    cardId: card.id,
    noteId: card.noteId,
    deckId: card.deckId,
    rating,
    reviewedAt,
    durationMs: 5000,
    before: {
      due: card.due,
      lastReview: card.lastReview,
      stability: card.stability,
      difficulty: card.difficulty,
      state: card.state,
      scheduleStatus: card.scheduleStatus,
      scheduledDays: card.scheduledDays,
      learningStep: card.learningStep,
    },
  }
}
