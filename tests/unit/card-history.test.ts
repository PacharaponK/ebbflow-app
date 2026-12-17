import { CardState, Rating } from '@/db/types'
import { cardHistory, cardSummary } from '@/lib/card-history'
import { makeCard, makeLog, makeReviewCard } from './fixtures'

const DAY = 86_400_000
const T = Date.UTC(2026, 2, 1)

describe('cardHistory', () => {
  it('lists answers newest first, each with the time it put the card away for', () => {
    const fresh = makeCard()
    const first = makeLog(fresh, T, Rating.Good)
    const learning = { ...fresh, state: CardState.Learning, due: T + 10 * 60_000 }
    const second = makeLog(learning, T + 10 * 60_000, Rating.Good)
    const now = makeReviewCard(T + 10 * 60_000 + 3 * DAY, { id: fresh.id })
    const third = makeLog(now, T + 4 * DAY, Rating.Again)
    const card = { ...now, state: CardState.Relearning, due: T + 4 * DAY + 10 * 60_000 }
    const other = makeLog(makeCard(), T)

    const history = cardHistory(card, [second, other, third, first])

    expect(history.map((entry) => entry.log.id)).toEqual([third.id, second.id, first.id])
    expect(history.map((entry) => entry.kind)).toEqual(['review', 'learning', 'new'])
    expect(history.map((entry) => entry.intervalMs)).toEqual([
      10 * 60_000,
      3 * DAY,
      10 * 60_000,
    ])
  })

  it('leaves the interval unknown when the card was reset to new afterwards', () => {
    const review = makeReviewCard(T)
    const log = makeLog(review, T)
    const reset = makeCard({ id: review.id })
    expect(cardHistory(reset, [log])[0]!.intervalMs).toBeNull()

    const later = makeLog(reset, T + DAY)
    const history = cardHistory(
      { ...reset, state: CardState.Learning, due: T + 2 * DAY },
      [log, later],
    )
    expect(history.map((entry) => entry.intervalMs)).toEqual([DAY, null])
  })
})

describe('cardSummary', () => {
  it('counts the answers and the time they took', () => {
    const card = makeReviewCard(T + 10 * DAY)
    const logs = [
      { ...makeLog(card, T), durationMs: 4000 },
      { ...makeLog(card, T + 2 * DAY), durationMs: 8000 },
    ]
    expect(cardSummary(cardHistory(card, logs))).toEqual({
      answers: 2,
      firstReview: T,
      lastReview: T + 2 * DAY,
      totalMs: 12_000,
      meanMs: 6000,
    })
    expect(cardSummary([])).toEqual({
      answers: 0,
      firstReview: null,
      lastReview: null,
      totalMs: 0,
      meanMs: null,
    })
  })
})
