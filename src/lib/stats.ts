import { type Card, CardState, type Rating, RATINGS, type ReviewLog } from '@/db/types'
import { DAY_MS, learningDayStart } from './time'

/**
 * Statistics for the stats page. Pure functions over cards and review logs, so each figure
 * can be checked by hand on a fixed collection. Days are learning days: they start at the
 * rollover hour (4 AM by default), like the review queue's "today".
 */

/** Cards younger than this interval are "young", the rest "mature" (Anki's line). */
export const MATURE_DAYS = 21

/** Learning days from today: 0 = today, -1 = yesterday, 2 = the day after tomorrow. */
export function dayOffset(time: number, now: number, rolloverHour: number): number {
  return dayOffsets(now, rolloverHour)(time)
}

const QUARTER_HOUR_MS = 15 * 60_000

/**
 * `dayOffset` for many times against the same `now`. A learning day starts on a whole local
 * hour, and every time zone offset and daylight-saving change is a whole number of quarter
 * hours, so all times in one quarter hour share a day: it is worked out once per quarter
 * hour instead of once per answer.
 */
export function dayOffsets(now: number, rolloverHour: number): (time: number) => number {
  const today = learningDayStart(now, rolloverHour)
  const known = new Map<number, number>()
  return (time) => {
    const quarter = Math.floor(time / QUARTER_HOUR_MS)
    let offset = known.get(quarter)
    if (offset === undefined) {
      const start = learningDayStart(quarter * QUARTER_HOUR_MS, rolloverHour)
      // Rounding absorbs the hour a daylight-saving change adds or removes.
      offset = Math.round((start - today) / DAY_MS)
      known.set(quarter, offset)
    }
    return offset
  }
}

/** What a review log was, by the card's state before the answer. */
export type ReviewKind = 'new' | 'learning' | 'review' | 'relearning'

export function reviewKind(log: ReviewLog): ReviewKind {
  switch (log.before.state) {
    case CardState.New:
      return 'new'
    case CardState.Learning:
      return 'learning'
    case CardState.Review:
      return 'review'
    default:
      return 'relearning'
  }
}

export interface DayActivity extends Record<ReviewKind, number> {
  /** 0 = today, negative = days ago. */
  offset: number
  total: number
  durationMs: number
}

/** Answers per day for the last `days` days (oldest first), split by kind. */
export function reviewsByDay(
  logs: readonly ReviewLog[],
  now: number,
  days: number,
  rolloverHour: number,
): DayActivity[] {
  const result: DayActivity[] = Array.from({ length: days }, (_, i) => ({
    offset: i - days + 1,
    new: 0,
    learning: 0,
    review: 0,
    relearning: 0,
    total: 0,
    durationMs: 0,
  }))
  const offsetOf = dayOffsets(now, rolloverHour)
  for (const log of logs) {
    const index = offsetOf(log.reviewedAt) + days - 1
    const day = result[index]
    if (!day) continue
    day[reviewKind(log)]++
    day.total++
    day.durationMs += log.durationMs
  }
  return result
}

export interface StudySummary {
  /** Days in the period with at least one answer. */
  daysStudied: number
  days: number
  answers: number
  durationMs: number
  /** Days in a row with answers, ending today (or yesterday when today has none yet). */
  streak: number
}

export function studySummary(activity: readonly DayActivity[]): StudySummary {
  let streak = 0
  for (let i = activity.length - 1; i >= 0; i--) {
    if (activity[i]!.total > 0) streak++
    else if (i < activity.length - 1) break
  }
  return {
    daysStudied: activity.filter((day) => day.total > 0).length,
    days: activity.length,
    answers: activity.reduce((sum, day) => sum + day.total, 0),
    durationMs: activity.reduce((sum, day) => sum + day.durationMs, 0),
    streak,
  }
}

const isActive = (card: Card) => card.deletedAt === undefined && !card.suspended

export interface ForecastDay {
  /** 0 = today, which also holds every overdue card. */
  offset: number
  young: number
  mature: number
  learning: number
  total: number
}

/** Cards due on each of the next `days` days, today included. New cards are not counted. */
export function dueForecast(
  cards: readonly Card[],
  now: number,
  days: number,
  rolloverHour: number,
): ForecastDay[] {
  const result: ForecastDay[] = Array.from({ length: days }, (_, offset) => ({
    offset,
    young: 0,
    mature: 0,
    learning: 0,
    total: 0,
  }))
  const offsetOf = dayOffsets(now, rolloverHour)
  for (const card of cards) {
    if (!isActive(card) || card.state === CardState.New) continue
    const offset = Math.max(0, offsetOf(card.due))
    const day = result[offset]
    if (!day) continue
    if (card.state !== CardState.Review) day.learning++
    else if (card.scheduledDays >= MATURE_DAYS) day.mature++
    else day.young++
    day.total++
  }
  return result
}

export interface Ratio {
  passed: number
  total: number
}

export interface Retention {
  young: Ratio
  mature: Ratio
  all: Ratio
}

const ratio = (): Ratio => ({ passed: 0, total: 0 })

/**
 * True retention: of the reviews of cards that were in review (not learning) during the
 * last `days` days, the share not answered Again. Split by the interval before the answer.
 */
export function trueRetention(
  logs: readonly ReviewLog[],
  now: number,
  days: number,
  rolloverHour: number,
): Retention {
  const result: Retention = { young: ratio(), mature: ratio(), all: ratio() }
  const offsetOf = dayOffsets(now, rolloverHour)
  for (const log of logs) {
    if (log.before.state !== CardState.Review) continue
    const offset = offsetOf(log.reviewedAt)
    if (offset > 0 || offset <= -days) continue
    const group = log.before.scheduledDays >= MATURE_DAYS ? result.mature : result.young
    const passed = log.rating > 1 ? 1 : 0
    group.total++
    group.passed += passed
    result.all.total++
    result.all.passed += passed
  }
  return result
}

/** A share from 0 to 1, or null when there is nothing to divide. */
export const share = ({ passed, total }: Ratio): number | null =>
  total === 0 ? null : passed / total

export type ButtonGroup = 'learning' | 'young' | 'mature'

export type ButtonCounts = Record<ButtonGroup, Record<Rating, number>>

const noAnswers = () =>
  Object.fromEntries(RATINGS.map((r) => [r, 0])) as Record<Rating, number>

/** FSRS difficulty (1–10) as 0–100%, the way Anki shows it. */
export const difficultyPercent = (difficulty: number): number =>
  ((difficulty - 1) / 9) * 100

/** How often each answer button was pressed in the last `days` days. */
export function answerButtons(
  logs: readonly ReviewLog[],
  now: number,
  days: number,
  rolloverHour: number,
): ButtonCounts {
  const result: ButtonCounts = {
    learning: noAnswers(),
    young: noAnswers(),
    mature: noAnswers(),
  }
  const offsetOf = dayOffsets(now, rolloverHour)
  for (const log of logs) {
    const offset = offsetOf(log.reviewedAt)
    if (offset > 0 || offset <= -days) continue
    const group: ButtonGroup =
      log.before.state !== CardState.Review
        ? 'learning'
        : log.before.scheduledDays >= MATURE_DAYS
          ? 'mature'
          : 'young'
    result[group][log.rating]++
  }
  return result
}

export interface AnswerTimes {
  count: number
  /** Milliseconds; null when there were no answers. */
  mean: number | null
  median: number | null
}

/**
 * Time spent per answer in the last `days` days. Answers longer than `capMs` count as the
 * cap, so a card left open during a break does not swamp the average (Anki caps at 60 s).
 */
export function answerTimes(
  logs: readonly ReviewLog[],
  now: number,
  days: number,
  rolloverHour: number,
  capMs = 60_000,
): AnswerTimes {
  const offsetOf = dayOffsets(now, rolloverHour)
  const times = logs
    .filter((log) => {
      const offset = offsetOf(log.reviewedAt)
      return offset <= 0 && offset > -days
    })
    .map((log) => Math.min(log.durationMs, capMs))
    .toSorted((a, b) => a - b)
  if (times.length === 0) return { count: 0, mean: null, median: null }
  const middle = Math.floor(times.length / 2)
  return {
    count: times.length,
    mean: times.reduce((sum, t) => sum + t, 0) / times.length,
    median:
      times.length % 2 === 1 ? times[middle]! : (times[middle - 1]! + times[middle]!) / 2,
  }
}

export interface Bucket {
  /** Lower edge, inclusive. */
  from: number
  /** Upper edge, exclusive; null for the last, open bucket. */
  to: number | null
  count: number
}

function histogram(values: readonly number[], edges: readonly number[]): Bucket[] {
  const buckets: Bucket[] = edges.map((from, i) => ({
    from,
    to: edges[i + 1] ?? null,
    count: 0,
  }))
  for (const value of values) {
    let i = buckets.length - 1
    while (i > 0 && value < buckets[i]!.from) i--
    buckets[i]!.count++
  }
  return buckets
}

/** Stability edges in days. */
export const STABILITY_EDGES = [0, 1, 3, 7, 14, 30, 90, 180, 365] as const

export interface MemorySpread {
  /** Cards that have been answered at least once and are not paused or deleted. */
  cards: number
  stability: Bucket[]
  /** Difficulty on Anki's 0–100% scale: (D − 1) / 9. Edges every 10%. */
  difficulty: Bucket[]
  /** Chance of recall now, 0–100%. Edges every 10%. */
  retrievability: Bucket[]
  averages: { stability: number; difficulty: number; retrievability: number } | null
}

const TENTHS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90] as const

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

/**
 * Where the studied cards' memory stands. `recall` gives a card's chance of recall now
 * (from the scheduler of its deck's settings).
 */
export function memorySpread(
  cards: readonly Card[],
  recall: (card: Card) => number,
): MemorySpread {
  const studied = cards.filter(
    (card) => isActive(card) && card.state !== CardState.New && card.lastReview !== null,
  )
  const stability = studied.map((card) => card.stability)
  const difficulty = studied.map((card) => difficultyPercent(card.difficulty))
  const retrievability = studied.map((card) => recall(card) * 100)
  return {
    cards: studied.length,
    stability: histogram(stability, STABILITY_EDGES),
    // 100% belongs in the last bucket, so edges stop at 90.
    difficulty: histogram(difficulty, TENTHS),
    retrievability: histogram(retrievability, TENTHS),
    averages:
      studied.length === 0
        ? null
        : {
            stability: mean(stability),
            difficulty: mean(difficulty),
            retrievability: mean(retrievability),
          },
  }
}

export interface CardCounts {
  new: number
  learning: number
  young: number
  mature: number
  suspended: number
  total: number
}

/** The cards by where they stand now; deleted cards are left out. */
export function cardCounts(cards: readonly Card[]): CardCounts {
  const counts: CardCounts = {
    new: 0,
    learning: 0,
    young: 0,
    mature: 0,
    suspended: 0,
    total: 0,
  }
  for (const card of cards) {
    if (card.deletedAt !== undefined) continue
    counts.total++
    if (card.suspended) counts.suspended++
    else if (card.state === CardState.New) counts.new++
    else if (card.state !== CardState.Review) counts.learning++
    else if (card.scheduledDays >= MATURE_DAYS) counts.mature++
    else counts.young++
  }
  return counts
}

/** The heatmap's span and the longest period the stats page offers. */
export const YEAR_DAYS = 365

/** Every figure on the stats page but the memory spread, for `days` up to `now`. */
export function pageFigures(
  cards: readonly Card[],
  logs: readonly ReviewLog[],
  now: number,
  days: number,
  rolloverHour: number,
) {
  const activity = reviewsByDay(logs, now, days, rolloverHour)
  const year = reviewsByDay(logs, now, YEAR_DAYS, rolloverHour)
  return {
    activity,
    today: activity.at(-1)!,
    summary: studySummary(activity),
    year,
    yearSummary: studySummary(year),
    forecast: dueForecast(cards, now, 30, rolloverHour),
    retention: trueRetention(logs, now, days, rolloverHour),
    buttons: answerButtons(logs, now, days, rolloverHour),
    times: answerTimes(logs, now, days, rolloverHour),
    counts: cardCounts(cards),
  }
}
