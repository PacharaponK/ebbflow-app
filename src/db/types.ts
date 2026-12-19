/**
 * Ebbflow's stored records. Times are epoch milliseconds so records survive IndexedDB and
 * JSON round-trips unchanged; the scheduler converts to and from ts-fsrs's Dates.
 */

export type ID = string

/** The settings every deck uses until it is given its own. */
export const DEFAULT_CONFIG_ID: ID = 'default'

export const CardState = { New: 0, Learning: 1, Review: 2, Relearning: 3 } as const
export type CardState = (typeof CardState)[keyof typeof CardState]

export const Rating = { Again: 1, Hard: 2, Good: 3, Easy: 4 } as const
export type Rating = (typeof Rating)[keyof typeof Rating]

export const RATINGS = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const

/** ts-fsrs's coarse status; `relearning` cards report `learning`. */
export type ScheduleStatus = 'new' | 'learning' | 'review'

/** FSRS-7 for new collections; FSRS-6 for imported histories without full review logs. */
export type FsrsVersion = 'FSRS-6' | 'FSRS-7'

/** A learning step such as `1m`, `10m`, `1h` or `1d`. */
export type Step = `${number}${'m' | 'h' | 'd'}`

/** Order in which unseen cards enter today's queue. */
export type NewCardOrder = 'sequential' | 'random'

/** Order in which due review cards appear today. */
export type ReviewCardOrder = 'due' | 'random'

export interface Deck {
  id: ID
  name: string // "Parent::Child" for hierarchy
  description?: string
  configId: ID
  createdAt: number
  updatedAt: number
  deletedAt?: number // soft delete, needed for sync
}

export interface DeckConfig {
  id: ID
  name: string
  newPerDay: number
  reviewsPerDay: number
  newCardOrder?: NewCardOrder
  reviewCardOrder?: ReviewCardOrder
  fsrsVersion: FsrsVersion
  desiredRetention: number // 0.7–0.97
  maximumInterval: number // days
  learningSteps: Step[]
  relearningSteps: Step[]
  /** Let a longer model interval skip the remaining learning steps (FSRS-7 default). */
  allowModelOverride: boolean
  autoplayAudio?: boolean
  enableFuzz: boolean
  weights: number[] | null // null = the preset for `fsrsVersion`
  updatedAt: number
}

export type NoteType = 'basic' | 'basic-reversed' | 'cloze'

export interface Note {
  id: ID
  deckId: ID
  type: NoteType
  fields: Record<string, string> // { Front, Back } or { Text, Extra }
  tags: string[]
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

/** The FSRS memory state of a card, as ts-fsrs 6 models it. */
export interface CardMemory {
  due: number
  lastReview: number | null
  stability: number
  /** FSRS-7's fast-decaying trace; absent on FSRS-6 cards. */
  stabilityFast?: number
  difficulty: number
  state: CardState
  scheduleStatus: ScheduleStatus
  scheduledDays: number // fractional under FSRS-7
  learningStep: number
}

export interface Card extends CardMemory {
  id: ID
  noteId: ID
  deckId: ID // denormalised for queue queries
  ordinal: number // 0 = forward, 1 = reverse, n = cloze n
  reps: number
  lapses: number
  suspended: boolean
  buriedUntil?: number
  flag?: 1 | 2 | 3 | 4
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

/**
 * One answer. Append-only: the ground truth for statistics, the optimiser and history
 * replay. Like ts-fsrs's revlog it records the card as it was *before* the answer.
 */
export interface ReviewLog {
  id: ID
  cardId: ID
  noteId: ID // denormalised for sibling burying
  deckId: ID
  rating: Rating
  reviewedAt: number
  durationMs: number
  before: CardMemory
}
