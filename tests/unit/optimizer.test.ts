import { CardState, Rating } from '@/db/types'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'
import { evaluate, predictionScore } from '@/scheduler/optimizer/evaluate'
import {
  countReviews,
  learningHistories,
  minuteOffset,
  toTrainingSet,
} from '@/scheduler/optimizer/history'
import { simulateHistory, TRUE_WEIGHTS } from '../support/simulate-history'
import { makeCard, makeLog, makeReviewCard } from './fixtures'

const T = Date.UTC(2026, 0, 5)
const DAY = 86_400_000

describe('learningHistories', () => {
  it('keeps each card’s answers from its last start as a new card, oldest first', () => {
    const fresh = makeCard()
    const learning = { ...fresh, state: CardState.Learning }
    const a1 = makeLog(fresh, T)
    const a2 = makeLog(learning, T + 600_000)
    const reset = makeLog(fresh, T + 9 * DAY) // answered as new again after a reset
    const a4 = makeLog(learning, T + 9 * DAY + 600_000)
    const other = makeCard()
    const b1 = makeLog(other, T + DAY)
    const imported = makeReviewCard(T)
    const c1 = makeLog(imported, T + 2 * DAY) // no answer as a new card: left out

    const histories = learningHistories([a4, b1, a2, c1, reset, a1])
    expect(histories.map((h) => h.map((log) => log.id))).toEqual([
      [reset.id, a4.id],
      [b1.id],
    ])
    expect(countReviews(histories)).toBe(3)
  })
})

describe('toTrainingSet', () => {
  it('lays the answers out in the trainer’s columns', () => {
    const fresh = makeCard()
    const review = makeReviewCard(T)
    const relearning = { ...review, state: CardState.Relearning }
    const set = toTrainingSet([
      [makeLog(fresh, T, Rating.Good), makeLog(review, T + DAY, Rating.Again)],
      [makeLog(makeCard(), T + 5, Rating.Easy), makeLog(relearning, T + 9, Rating.Hard)],
    ])
    expect([...set.cids]).toEqual([1n, 1n, 2n, 2n])
    expect([...set.eases]).toEqual([3, 1, 4, 2])
    expect([...set.ids]).toEqual([
      BigInt(T),
      BigInt(T + DAY),
      BigInt(T + 5),
      BigInt(T + 9),
    ])
    expect([...set.types]).toEqual([0, 1, 0, 2])
  })
})

describe('minuteOffset', () => {
  it('shifts UTC to the local day that starts at the rollover hour', () => {
    const at = new Date(T)
    expect(minuteOffset(at, 4)).toBe(-at.getTimezoneOffset() - 240)
  })
})

describe('evaluate', () => {
  it('scores the learner’s true memory better than the default weights', async () => {
    const { logs } = await simulateHistory({ deckId: 'd', start: T, days: 120, seed: 3 })
    const histories = learningHistories(logs)
    expect(countReviews(histories)).toBeGreaterThan(2000)

    const offset = 0
    const fsrs6 = { ...DEFAULT_DECK_CONFIG, fsrsVersion: 'FSRS-6' as const }
    const truth = evaluate(
      await createScheduler({ ...fsrs6, weights: [...TRUE_WEIGHTS] }),
      histories,
      offset,
    )
    const defaults6 = evaluate(await createScheduler(fsrs6), histories, offset)
    const defaults7 = evaluate(
      await createScheduler(DEFAULT_DECK_CONFIG),
      histories,
      offset,
    )

    expect(truth.count).toBeGreaterThan(1000)
    expect(truth.count).toBe(defaults6.count)
    expect(truth.logLoss).toBeLessThan(defaults6.logLoss)
    expect(truth.logLoss).toBeLessThan(defaults7.logLoss)
    expect(predictionScore(truth)).toBeGreaterThan(predictionScore(defaults6))
    expect(predictionScore(truth)).toBeLessThan(1)
  })

  it('has nothing to score without answers on later days', async () => {
    const fit = evaluate(await createScheduler(DEFAULT_DECK_CONFIG), [], 0)
    expect(fit.count).toBe(0)
    expect(fit.logLoss).toBeNaN()
  })
})
