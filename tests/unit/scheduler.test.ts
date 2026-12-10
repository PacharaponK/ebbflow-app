import { CardState, Rating, RATINGS } from '@/db/types'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { createScheduler, getScheduler, type SchedulerConfig } from '@/scheduler/fsrs'
import { DAY_MS, MINUTE_MS } from '@/lib/time'
import { makeCard } from './fixtures'

const NOW = Date.parse('2026-01-01T09:00:00.000Z')

/** Learning steps honoured and no randomness: every interval is predictable. */
const STEPS: SchedulerConfig = {
  ...DEFAULT_DECK_CONFIG,
  allowModelOverride: false,
  enableFuzz: false,
}

describe('FSRS scheduler (ts-fsrs 6)', () => {
  it('previews all four ratings with intervals that grow from Again to Easy', async () => {
    const scheduler = await createScheduler(STEPS)
    const preview = scheduler.preview(makeCard({ due: NOW }), NOW)

    expect(Object.keys(preview).map(Number)).toEqual([...RATINGS])
    expect(preview[Rating.Again].intervalMs).toBe(1 * MINUTE_MS)
    expect(preview[Rating.Good].intervalMs).toBe(10 * MINUTE_MS)
    const intervals = RATINGS.map((r) => preview[r].intervalMs)
    expect(intervals).toEqual(intervals.toSorted((a, b) => a - b))
    expect(preview[Rating.Easy].card.state).toBe(CardState.Review)
  })

  it('review matches its preview and leaves the input card untouched', async () => {
    const scheduler = await createScheduler(STEPS)
    const card = makeCard({ due: NOW, suspended: false, flag: 2 })
    const snapshot = structuredClone(card)

    const { card: next, log } = scheduler.review(card, Rating.Good, NOW)

    expect(card).toEqual(snapshot)
    expect(next).toEqual(scheduler.preview(card, NOW)[Rating.Good].card)
    expect(next).toMatchObject({
      id: card.id,
      noteId: card.noteId,
      flag: 2,
      state: CardState.Learning,
      learningStep: 1,
      reps: 1,
      lastReview: NOW,
      due: NOW + 10 * MINUTE_MS,
    })
    expect(log).toMatchObject({
      cardId: card.id,
      noteId: card.noteId,
      rating: Rating.Good,
    })
    expect(log.reviewedAt).toBe(NOW)
    expect(log.before).toMatchObject({ state: CardState.New, due: NOW, lastReview: null })
  })

  it('graduates through the learning steps, then lapses on Again', async () => {
    const scheduler = await createScheduler(STEPS)
    let card = makeCard({ due: NOW })
    let now = NOW
    for (const step of [Rating.Good, Rating.Good]) {
      card = scheduler.review(card, step, now).card
      now = card.due
    }
    expect(card.state).toBe(CardState.Review)
    expect(card.due - card.lastReview!).toBeGreaterThanOrEqual(DAY_MS)

    const lapsed = scheduler.review(card, Rating.Again, card.due).card
    expect(lapsed).toMatchObject({ state: CardState.Relearning, lapses: 1 })
    expect(lapsed.due - card.due).toBe(10 * MINUTE_MS)
  })

  it('by default lets FSRS-7 skip learning steps when it predicts a longer interval', async () => {
    const scheduler = await createScheduler({ ...DEFAULT_DECK_CONFIG, enableFuzz: false })
    const { card } = scheduler.review(makeCard({ due: NOW }), Rating.Good, NOW)
    expect(card.state).toBe(CardState.Review)
    expect(card.due - NOW).toBeGreaterThan(DAY_MS)
  })

  it('works on cards that went through JSON, as stored cards do', async () => {
    const scheduler = await createScheduler(STEPS)
    const first = scheduler.review(makeCard({ due: NOW }), Rating.Easy, NOW).card
    const stored = JSON.parse(JSON.stringify(first))
    expect(stored).toEqual(first)
    const second = scheduler.review(stored, Rating.Good, first.due).card
    expect(second.reps).toBe(2)
    expect(second.due).toBeGreaterThan(first.due)
  })

  it('fuzz is deterministic for a given card', async () => {
    const scheduler = await createScheduler({ ...STEPS, enableFuzz: true })
    const card = scheduler.review(
      makeCard({ id: 'fixed', due: NOW }),
      Rating.Easy,
      NOW,
    ).card
    const a = scheduler.review(card, Rating.Good, card.due).card
    const b = scheduler.review(card, Rating.Good, card.due).card
    expect(a).toEqual(b)
  })

  it('retrievability is 0 before the first review and falls over time', async () => {
    const scheduler = await createScheduler(STEPS)
    const fresh = makeCard({ due: NOW })
    expect(scheduler.retrievability(fresh, NOW)).toBe(0)

    const card = scheduler.review(fresh, Rating.Easy, NOW).card
    const r = [0, 1, 7, 30].map((d) => scheduler.retrievability(card, NOW + d * DAY_MS))
    expect(r[0]).toBeCloseTo(1, 4) // FSRS-7 caps recall at 0.99999
    expect(r).toEqual(r.toSorted((a, b) => b - a))
    expect(scheduler.retrievability(card, card.due)).toBeCloseTo(0.9, 1)
  })

  it('FSRS-6 schedules without the fast trace', async () => {
    const scheduler = await createScheduler({ ...STEPS, fsrsVersion: 'FSRS-6' })
    expect(scheduler.version).toBe('FSRS-6')
    const { card } = scheduler.review(makeCard({ due: NOW }), Rating.Good, NOW)
    expect(card.stabilityFast).toBeUndefined()
    expect(card).toMatchObject({ state: CardState.Learning, due: NOW + 10 * MINUTE_MS })
  })

  it('getScheduler reuses one scheduler per configuration', async () => {
    expect(getScheduler(STEPS)).toBe(getScheduler({ ...STEPS }))
    expect(getScheduler(STEPS)).not.toBe(
      getScheduler({ ...STEPS, desiredRetention: 0.85 }),
    )
  })
})
