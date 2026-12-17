import { DefaultScheduler } from 'ts-fsrs'
import type { Card, CardMemory, DeckConfig, FsrsVersion, Rating } from '@/db/types'
import { RATINGS } from '@/db/types'
import type { PreviewOutcome, ReviewLogDraft, Scheduler, ScheduleResult } from './types'

/** The scheduler settings that come from a deck's options. */
export type SchedulerConfig = Pick<
  DeckConfig,
  | 'fsrsVersion'
  | 'desiredRetention'
  | 'maximumInterval'
  | 'learningSteps'
  | 'relearningSteps'
  | 'allowModelOverride'
  | 'enableFuzz'
  | 'weights'
>

// ---- ts-fsrs 6 boundary -------------------------------------------------------------
// DefaultScheduler's types differ per FSRS version and do not narrow on a runtime
// version, so the parts Ebbflow uses are described here once and checked by the tests.

interface FsrsCard {
  cardId: string
  dueAt: Date
  lastReviewAt: Date | null
  stability: number
  stabilityFast?: number
  difficulty: number
  state: number
  scheduleStatus: string
  reps: number
  lapses: number
  scheduledDays: number
  learningStep: number
}

type FsrsRevlog = Omit<FsrsCard, 'reps' | 'lapses'> & { rating: number; reviewTime: Date }

interface FsrsEngine {
  review(input: { card: FsrsCard; grade: number; now: Date }): {
    card: FsrsCard
    revlog: FsrsRevlog
  }
  preview(input: { card: FsrsCard; now: Date }): Iterable<{
    grade: number
    card: FsrsCard
    revlog: FsrsRevlog
  }>
  chrono: { difference(from: Date, to: Date): number }
  model: { forgettingCurve(memory: FsrsCard, elapsedDays: number): number }
}

function toFsrs(card: Card, version: FsrsVersion): FsrsCard {
  const fsrsCard: FsrsCard = {
    cardId: card.id,
    dueAt: new Date(card.due),
    lastReviewAt: card.lastReview === null ? null : new Date(card.lastReview),
    stability: card.stability,
    difficulty: card.difficulty,
    state: card.state,
    scheduleStatus: card.scheduleStatus,
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep,
  }
  if (version === 'FSRS-7')
    fsrsCard.stabilityFast = card.stabilityFast ?? card.stability * 0.8
  return fsrsCard
}

function memoryFrom(source: Omit<FsrsCard, 'cardId' | 'reps' | 'lapses'>): CardMemory {
  const memory: CardMemory = {
    due: source.dueAt.getTime(),
    lastReview: source.lastReviewAt?.getTime() ?? null,
    stability: source.stability,
    difficulty: source.difficulty,
    state: source.state as CardMemory['state'],
    scheduleStatus: source.scheduleStatus as CardMemory['scheduleStatus'],
    scheduledDays: source.scheduledDays,
    learningStep: source.learningStep,
  }
  if (source.stabilityFast !== undefined) memory.stabilityFast = source.stabilityFast
  return memory
}

function toResult(before: Card, next: FsrsCard, revlog: FsrsRevlog): ScheduleResult {
  const card: Card = {
    ...before,
    ...memoryFrom(next),
    reps: next.reps,
    lapses: next.lapses,
  }
  if (next.stabilityFast === undefined) delete card.stabilityFast
  const log: ReviewLogDraft = {
    cardId: before.id,
    noteId: before.noteId,
    deckId: before.deckId,
    rating: revlog.rating as Rating,
    reviewedAt: revlog.reviewTime.getTime(),
    before: memoryFrom(revlog),
  }
  return { card, log }
}

// ---- Ebbflow scheduler --------------------------------------------------------------

export async function createScheduler(config: SchedulerConfig): Promise<Scheduler> {
  const engine = (await DefaultScheduler({
    version: config.fsrsVersion,
    desiredRetention: config.desiredRetention,
    maximumInterval: config.maximumInterval,
    learningSteps: config.learningSteps,
    relearningSteps: config.relearningSteps,
    allowModelOverride: config.allowModelOverride,
    enableFuzz: config.enableFuzz,
    ...(config.weights ? { weights: config.weights } : {}),
  })) as unknown as FsrsEngine
  const version = config.fsrsVersion

  return {
    version,

    preview(card, now) {
      const outcomes = {} as Record<Rating, PreviewOutcome>
      for (const item of engine.preview({
        card: toFsrs(card, version),
        now: new Date(now),
      })) {
        const result = toResult(card, item.card, item.revlog)
        outcomes[item.grade as Rating] = { ...result, intervalMs: result.card.due - now }
      }
      for (const rating of RATINGS) {
        if (!outcomes[rating])
          throw new Error(`ts-fsrs preview is missing rating ${rating}`)
      }
      return outcomes
    },

    review(card, rating, now) {
      const { card: next, revlog } = engine.review({
        card: toFsrs(card, version),
        grade: rating,
        now: new Date(now),
      })
      return toResult(card, next, revlog)
    },

    retrievability(card, now) {
      if (card.lastReview === null) return 0
      const elapsed = engine.chrono.difference(new Date(card.lastReview), new Date(now))
      return engine.model.forgettingCurve(toFsrs(card, version), Math.max(0, elapsed))
    },
  }
}

const cache = new Map<string, Promise<Scheduler>>()

/** One scheduler per distinct configuration; creating one loads the model asynchronously. */
export function getScheduler(config: SchedulerConfig): Promise<Scheduler> {
  const key = JSON.stringify([
    config.fsrsVersion,
    config.desiredRetention,
    config.maximumInterval,
    config.learningSteps,
    config.relearningSteps,
    config.allowModelOverride,
    config.enableFuzz,
    config.weights,
  ])
  let scheduler = cache.get(key)
  if (!scheduler) {
    scheduler = createScheduler(config)
    cache.set(key, scheduler)
    scheduler.catch(() => cache.delete(key))
  }
  return scheduler
}
