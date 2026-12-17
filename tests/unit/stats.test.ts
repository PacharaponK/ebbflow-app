import {
  type Card,
  type CardMemory,
  CardState,
  type Rating,
  type ReviewLog,
} from '@/db/types'
import {
  answerButtons,
  answerTimes,
  cardCounts,
  dayOffset,
  dayOffsets,
  dueForecast,
  memorySpread,
  reviewsByDay,
  share,
  studySummary,
  trueRetention,
} from '@/lib/stats'
import { DAY_MS, learningDayStart } from '@/lib/time'
import { newCardMemory } from '@/scheduler/defaults'

// A small collection whose every figure is worked out by hand in the comments.
// "Now" is 10 March 2026, 12:00 local time; learning days start at 4 AM.
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const ROLLOVER = 4
const NOW = new Date('2026-03-10T12:00:00').getTime()
const at = (date: string) => new Date(date).getTime()

function card(id: string, memory: Partial<CardMemory>, extra: Partial<Card> = {}): Card {
  return {
    ...newCardMemory(NOW),
    ...memory,
    id,
    noteId: id,
    deckId: 'd',
    ordinal: 0,
    reps: 0,
    lapses: 0,
    suspended: false,
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  }
}

function log(
  reviewedAt: number,
  state: CardState,
  rating: Rating,
  durationMs: number,
  scheduledDays = 0,
): ReviewLog {
  return {
    id: String(reviewedAt),
    cardId: 'c',
    noteId: 'n',
    deckId: 'd',
    rating,
    reviewedAt,
    durationMs,
    before: { ...newCardMemory(reviewedAt), state, scheduledDays },
  }
}

const LOGS = [
  log(at('2026-03-10T09:00:00'), CardState.New, 3, 5_000), // today
  log(at('2026-03-10T03:00:00'), CardState.Learning, 1, 70_000), // before 4 AM: yesterday
  log(at('2026-03-08T10:00:00'), CardState.Review, 3, 8_000, 10), // 2 days ago, young
  log(at('2026-03-08T11:00:00'), CardState.Review, 1, 4_000, 30), // 2 days ago, mature
  log(at('2026-01-29T10:00:00'), CardState.Review, 4, 2_000, 25), // 40 days ago
]

describe('dayOffset', () => {
  it('counts learning days, which start at the rollover hour', () => {
    expect(dayOffset(at('2026-03-10T04:00:00'), NOW, ROLLOVER)).toBe(0)
    expect(dayOffset(at('2026-03-10T03:59:00'), NOW, ROLLOVER)).toBe(-1)
    expect(dayOffset(at('2026-03-11T04:00:00'), NOW, ROLLOVER)).toBe(1)
    expect(dayOffset(at('2026-03-01T12:00:00'), NOW, ROLLOVER)).toBe(-9)
  })

  it.each([
    ['Asia/Bangkok', -420],
    ['America/New_York', 300],
    ['Asia/Kolkata', -330], // UTC+5:30
    ['Asia/Kathmandu', -345], // UTC+5:45
    ['Australia/Lord_Howe', -660], // a 30-minute daylight-saving change
  ])(
    'works out each quarter hour once without changing any day (%s)',
    (zone, minutes) => {
      vi.stubEnv('TZ', zone)
      try {
        const now = Date.parse('2026-12-17T10:00:00Z')
        expect(new Date(now).getTimezoneOffset()).toBe(minutes)
        const offsetOf = dayOffsets(now, ROLLOVER)
        const today = learningDayStart(now, ROLLOVER)
        const wrong: string[] = []
        // Every 7 minutes for two years, through the daylight-saving changes.
        for (
          let time = now - 730 * DAY_MS;
          time < now + 30 * DAY_MS;
          time += 7 * 60_000
        ) {
          const expected = Math.round((learningDayStart(time, ROLLOVER) - today) / DAY_MS)
          if (offsetOf(time) !== expected) wrong.push(new Date(time).toISOString())
        }
        expect(wrong).toEqual([])
      } finally {
        vi.unstubAllEnvs()
        // Windows keeps the last time zone after deleting TZ.
        vi.stubEnv('TZ', localZone)
      }
    },
  )
})

describe('reviewsByDay and studySummary', () => {
  it('puts each answer on its learning day, split by the card state before it', () => {
    const days = reviewsByDay(LOGS, NOW, 3, ROLLOVER)
    expect(days).toEqual([
      {
        offset: -2,
        new: 0,
        learning: 0,
        review: 2,
        relearning: 0,
        total: 2,
        durationMs: 12_000,
      },
      {
        offset: -1,
        new: 0,
        learning: 1,
        review: 0,
        relearning: 0,
        total: 1,
        durationMs: 70_000,
      },
      {
        offset: 0,
        new: 1,
        learning: 0,
        review: 0,
        relearning: 0,
        total: 1,
        durationMs: 5_000,
      },
    ])
    expect(studySummary(days)).toEqual({
      daysStudied: 3,
      days: 3,
      answers: 4,
      durationMs: 87_000,
      streak: 3,
    })
  })

  it('keeps a streak alive when today has no answers yet', () => {
    const days = reviewsByDay(LOGS.slice(1), NOW, 3, ROLLOVER)
    expect(days.map((day) => day.total)).toEqual([2, 1, 0])
    expect(studySummary(days).streak).toBe(2)
  })
})

describe('trueRetention', () => {
  it('counts only reviews of cards in review within the period', () => {
    // 30 days: the young review passed (Good), the mature one failed (Again); the 40-day-old
    // review and the learning answers do not count.
    const retention = trueRetention(LOGS, NOW, 30, ROLLOVER)
    expect(retention).toEqual({
      young: { passed: 1, total: 1 },
      mature: { passed: 0, total: 1 },
      all: { passed: 1, total: 2 },
    })
    expect(share(retention.all)).toBe(0.5)
    expect(share({ passed: 0, total: 0 })).toBeNull()
    // A year also takes in the 40-day-old mature Easy: 1 of 2 mature.
    expect(trueRetention(LOGS, NOW, 365, ROLLOVER).mature).toEqual({
      passed: 1,
      total: 2,
    })
  })
})

describe('answerButtons and answerTimes', () => {
  it('counts the buttons by learning, young and mature', () => {
    expect(answerButtons(LOGS, NOW, 30, ROLLOVER)).toEqual({
      learning: { 1: 1, 2: 0, 3: 1, 4: 0 },
      young: { 1: 0, 2: 0, 3: 1, 4: 0 },
      mature: { 1: 1, 2: 0, 3: 0, 4: 0 },
    })
  })

  it('averages answer time with long answers capped at a minute', () => {
    // 5 s, 70 s → 60 s, 8 s, 4 s: mean (5 + 60 + 8 + 4) / 4 = 19.25 s; median (5 + 8) / 2.
    expect(answerTimes(LOGS, NOW, 30, ROLLOVER)).toEqual({
      count: 4,
      mean: 19_250,
      median: 6_500,
    })
    expect(answerTimes([], NOW, 30, ROLLOVER)).toEqual({
      count: 0,
      mean: null,
      median: null,
    })
  })
})

const CARDS = [
  card('new', {}),
  card('learning', {
    state: CardState.Learning,
    due: NOW - 3_600_000,
    lastReview: NOW - 7_200_000,
    stability: 0.5,
    difficulty: 1,
  }),
  card('young', {
    state: CardState.Review,
    scheduledDays: 10,
    due: at('2026-03-12T10:00:00'),
    lastReview: at('2026-03-02T10:00:00'),
    stability: 5,
    difficulty: 5.5,
  }),
  card('mature-overdue', {
    state: CardState.Review,
    scheduledDays: 30,
    due: at('2026-03-09T10:00:00'),
    lastReview: at('2026-02-07T10:00:00'),
    stability: 40,
    difficulty: 10,
  }),
  card(
    'paused',
    {
      state: CardState.Review,
      scheduledDays: 5,
      due: NOW,
      lastReview: NOW - 1,
      stability: 9,
    },
    { suspended: true },
  ),
  card(
    'deleted',
    { state: CardState.Review, due: NOW, lastReview: NOW },
    { deletedAt: 1 },
  ),
  card('mature-later', {
    state: CardState.Review,
    scheduledDays: 21,
    due: at('2026-04-19T10:00:00'),
    lastReview: at('2026-02-01T10:00:00'),
    stability: 400,
    difficulty: 3,
  }),
]

describe('dueForecast and cardCounts', () => {
  it('puts overdue cards on today and leaves out new, paused and deleted cards', () => {
    const forecast = dueForecast(CARDS, NOW, 30, ROLLOVER)
    expect(forecast).toHaveLength(30)
    expect(forecast[0]).toEqual({ offset: 0, young: 0, mature: 1, learning: 1, total: 2 })
    expect(forecast[2]).toEqual({ offset: 2, young: 1, mature: 0, learning: 0, total: 1 })
    // The card due in 40 days is past the 30 shown.
    expect(forecast.reduce((sum, day) => sum + day.total, 0)).toBe(3)
  })

  it('counts cards by where they stand', () => {
    expect(cardCounts(CARDS)).toEqual({
      new: 1,
      learning: 1,
      young: 1,
      mature: 2,
      suspended: 1,
      total: 6,
    })
  })
})

const counts = (buckets: { from: number; count: number }[]) =>
  Object.fromEntries(buckets.filter((b) => b.count > 0).map((b) => [b.from, b.count]))

describe('memorySpread', () => {
  it('bins stability, difficulty and recall for studied cards', () => {
    const recall: Record<string, number> = {
      learning: 0.95,
      young: 0.85,
      'mature-overdue': 0.42,
      'mature-later': 0.999,
    }
    const spread = memorySpread(CARDS, (c) => recall[c.id]!)
    expect(spread.cards).toBe(4)
    // Stability 0.5, 5, 40, 400 days.
    expect(counts(spread.stability)).toEqual({ 0: 1, 3: 1, 30: 1, 365: 1 })
    // Difficulty (D − 1) / 9: 0%, 50%, 100%, 22%.
    expect(counts(spread.difficulty)).toEqual({ 0: 1, 20: 1, 50: 1, 90: 1 })
    // Recall 95%, 85%, 42%, 99.9%.
    expect(counts(spread.retrievability)).toEqual({ 40: 1, 80: 1, 90: 2 })
    expect(spread.averages!.stability).toBeCloseTo((0.5 + 5 + 40 + 400) / 4)
    expect(spread.averages!.difficulty).toBeCloseTo((0 + 50 + 100 + 200 / 9) / 4)
    expect(spread.averages!.retrievability).toBeCloseTo((95 + 85 + 42 + 99.9) / 4)
    expect(memorySpread([], () => 1).averages).toBeNull()
  })
})
