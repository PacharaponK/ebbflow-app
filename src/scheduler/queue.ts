import type {
  Card,
  DeckConfig,
  ID,
  NewCardOrder,
  ReviewCardOrder,
  ReviewLog,
} from '@/db/types'
import { CardState } from '@/db/types'
import { learningDayStart, nextLearningDayStart } from '@/lib/time'
import { DEFAULT_ROLLOVER_HOUR, LEARN_AHEAD_MS } from './defaults'

export interface QueueOrder {
  new?: NewCardOrder
  review?: ReviewCardOrder
}

export interface QueueInput {
  /** Candidate cards, e.g. every card in a deck. Deleted, suspended and buried are skipped. */
  cards: readonly Card[]
  /** Review logs of the current learning day; older ones are ignored. */
  todayLogs: readonly ReviewLog[]
  limits: Pick<DeckConfig, 'newPerDay' | 'reviewsPerDay'>
  /** Optional card ordering; learning cards always stay in due order to preserve FSRS steps. */
  order?: QueueOrder
  now: number
  rolloverHour?: number
  learnAheadMs?: number
}

export interface QueueCounts {
  new: number
  learning: number
  review: number
}

export interface Queue {
  /**
   * Cards to show, in order: learning cards that are due, then reviews and new cards
   * interleaved, then learning cards due soon (within the learn-ahead window), as in Anki.
   */
  cards: Card[]
  counts: QueueCounts
  /** When the next learning card left for today falls due; null if none. */
  nextLearningDue: number | null
  /** Earliest time an empty queue can offer a card again. */
  nextStudyAt: number | null
}

const isLearning = (card: Card) =>
  card.state === CardState.Learning || card.state === CardState.Relearning

const byDue = (a: Card, b: Card) => a.due - b.due || a.id.localeCompare(b.id)
/** Learn-ahead only applies to a same-day step when nothing else is due. */
export function isEarlyLearning(card: Card, now: number) {
  if (!isLearning(card) || card.due <= now || card.due > now + LEARN_AHEAD_MS)
    return false
  const start = learningDayStart(now, DEFAULT_ROLLOVER_HOUR)
  return (
    card.due < nextLearningDayStart(start) &&
    (card.lastReview === null || card.lastReview >= start)
  )
}

/** After a rating the new step can also precede other early steps in the queue. */
export function repeatsImmediately(card: Card, now: number, queue: readonly Card[]) {
  if (!isEarlyLearning(card, now)) return false
  const next = queue.find((other) => other.id !== card.id)
  return !next || (isEarlyLearning(next, now) && byDue(card, next) < 0)
}

const byCreation = (a: Card, b: Card) =>
  a.createdAt - b.createdAt || a.ordinal - b.ordinal || a.id.localeCompare(b.id)

/**
 * Deterministic 32-bit hash for a card on a given learning day.
 * Same card + same learning day always gets the same rank, so answering, refreshing or
 * undoing mid-session never reshuffles the remaining queue, while the next day gets a
 * fresh order.
 */
function dailyRank(cardId: ID, dayIndex: number, salt: number): number {
  let h = (2166136261 ^ dayIndex ^ salt) >>> 0
  for (let i = 0; i < cardId.length; i++) {
    h ^= cardId.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  // Murmur3 32-bit avalanche so sequential IDs (e.g. "card-1", "card-2") disperse evenly.
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

function sortByDailyRank(cards: readonly Card[], dayStart: number, salt: number): Card[] {
  const dayIndex = Math.floor(dayStart / 3_600_000)
  return cards
    .map((card) => ({ card, rank: dailyRank(card.id, dayIndex, salt) }))
    .toSorted((a, b) => a.rank - b.rank || a.card.id.localeCompare(b.card.id))
    .map((entry) => entry.card)
}

/**
 * Builds today's review queue. Pure: rebuild it after every answer so learning cards that
 * fall due mid-session join the queue.
 *
 * Only one card per note is shown each day (sibling burying): new and review cards are
 * skipped when another card of their note was answered today or is already queued.
 */
export function buildQueue(input: QueueInput): Queue {
  const { now, limits, order } = input
  const learnAheadMs = input.learnAheadMs ?? LEARN_AHEAD_MS
  const rollover = input.rolloverHour ?? DEFAULT_ROLLOVER_HOUR
  const dayStart = learningDayStart(now, rollover)
  const dayEnd = nextLearningDayStart(dayStart)

  const logs = input.todayLogs.filter((log) => log.reviewedAt >= dayStart)
  const newDone = new Set(
    logs.filter((log) => log.before.state === CardState.New).map((log) => log.cardId),
  ).size
  const reviewsDone = logs.filter((log) => log.before.state === CardState.Review).length

  const available = input.cards.filter(
    (card) =>
      card.deletedAt === undefined &&
      !card.suspended &&
      !(card.buriedUntil !== undefined && card.buriedUntil > now),
  )

  // A card just failed is due again in a minute or so. It waits behind the other cards and
  // comes back once due; it's only shown early (learn-ahead) when nothing else is left.
  const learningDue: Card[] = []
  const learningAhead: Card[] = []
  let nextLearningDue: number | null = null
  for (const card of available) {
    if (!isLearning(card) || card.due >= dayEnd) continue
    // Scheduled on an earlier day (e.g. Hard on a new card: back in ~14 hours), it is due
    // all of today, as in Anki, not only from its exact time.
    const fromEarlierDay = card.lastReview !== null && card.lastReview < dayStart
    if (card.due <= now || fromEarlierDay) learningDue.push(card)
    else if (card.due <= now + learnAheadMs) learningAhead.push(card)
    else nextLearningDue = Math.min(nextLearningDue ?? Infinity, card.due)
  }
  learningDue.sort(byDue)
  learningAhead.sort(byDue)
  const learning = [...learningDue, ...learningAhead]

  const answeredToday = new Map<ID, Set<ID>>()
  for (const log of logs) {
    const cards = answeredToday.get(log.noteId) ?? new Set<ID>()
    answeredToday.set(log.noteId, cards.add(log.cardId))
  }
  const siblingAnswered = (card: Card) =>
    [...(answeredToday.get(card.noteId) ?? [])].some((id) => id !== card.id)

  const takenNotes = new Set<ID>(learning.map((card) => card.noteId))
  const take = (candidates: Card[], limit: number): Card[] => {
    const picked: Card[] = []
    for (const card of candidates) {
      if (picked.length >= limit) break
      if (siblingAnswered(card) || takenNotes.has(card.noteId)) continue
      takenNotes.add(card.noteId)
      picked.push(card)
    }
    return picked
  }

  const reviewCandidates = available.filter(
    (c) => c.state === CardState.Review && c.due < dayEnd,
  )
  const sortedReviews =
    order?.review === 'random'
      ? sortByDailyRank(reviewCandidates, dayStart, 0x524556)
      : reviewCandidates.toSorted(byDue)
  const reviews = take(sortedReviews, Math.max(0, limits.reviewsPerDay - reviewsDone))

  const newCandidates = available.filter((c) => c.state === CardState.New)
  const sortedNew =
    order?.new === 'random'
      ? sortByDailyRank(newCandidates, dayStart, 0x4e4557)
      : newCandidates.toSorted(byCreation)
  const fresh = take(sortedNew, Math.max(0, limits.newPerDay - newDone))

  const cards = [...learningDue, ...interleave(reviews, fresh), ...learningAhead]
  let nextStudyAt = Infinity
  if (!cards.length) {
    for (const card of input.cards) {
      if (card.deletedAt !== undefined || card.suspended) continue
      const unburied = card.buriedUntil ?? 0
      let ready: number
      if (isLearning(card)) {
        ready =
          card.due >= dayEnd
            ? learningDayStart(card.due, rollover)
            : card.lastReview !== null && card.lastReview < dayStart
              ? dayStart
              : card.due - learnAheadMs
      } else {
        const isNew = card.state === CardState.New
        const limit = isNew ? limits.newPerDay : limits.reviewsPerDay
        if (!limit) continue
        const capped = (isNew ? newDone : reviewsDone) >= limit
        ready = isNew ? dayStart : learningDayStart(card.due, rollover)
        if (capped || siblingAnswered(card)) ready = Math.max(ready, dayEnd)
      }
      nextStudyAt = Math.min(nextStudyAt, Math.max(ready, unburied))
    }
  }
  return {
    cards,
    counts: { new: fresh.length, learning: learning.length, review: reviews.length },
    nextLearningDue,
    nextStudyAt: Number.isFinite(nextStudyAt) ? nextStudyAt : null,
  }
}

/** Spreads `b` evenly through `a`, keeping each list's order. Ties go to `a`. */
export function interleave<T>(a: readonly T[], b: readonly T[]): T[] {
  const out: T[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    const progressA = i < a.length ? (i + 0.5) / a.length : Infinity
    const progressB = j < b.length ? (j + 0.5) / b.length : Infinity
    out.push(progressA <= progressB ? a[i++]! : b[j++]!)
  }
  return out
}
