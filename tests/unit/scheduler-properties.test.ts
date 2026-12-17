import * as fc from 'fast-check'
import { RATINGS, type Rating } from '@/db/types'
import { DAY_MS, MINUTE_MS } from '@/lib/time'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'
import { makeCard } from './fixtures'

// Independent scalar equations from open-spaced-repetition/fsrs-rs src/model_v7.rs.
// Pin the audited defaults and round each state to ts-fsrs's eight decimal places.
const w = [
  0.1104, 2.2395, 3.9221, 11.7841, 6.1686, 0.6457, 3.6807, 1.9795, 0, 1.3826, 0.7024,
  0.5999, 0.8146, 0.6398, 1, 1.3207, 0.6707, 3.8668, 0.4416, 0.0934, 1.8631, 0.6162,
  1.0869, 0.1567, 0.0801, 0.2421, 0.9464, 0.1433, 0.7145, 0, 0.5667, 0.3734, 0.5333,
  0.3048,
] as const
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
const round = (x: number) => Math.round(x * 1e8) / 1e8
const initial = (rating: number) => w[4] - Math.exp(w[5] * (rating - 1)) + 1
type Memory = { slow: number; fast: number; difficulty: number }

function step(previous: Memory | undefined, days: number, grade: Rating): Memory {
  if (!previous) {
    const slow = w[grade - 1]!
    return {
      slow,
      fast: round(0.8 * slow),
      difficulty: clamp(round(initial(grade)), 1, 10),
    }
  }
  const { slow, fast, difficulty: d } = previous
  const decay = -clamp(w[23] * fast ** (w[33] - 0.3), 0.01, 0.95)
  const fastRecall =
    (1 + ((Math.exp(Math.min(60, Math.log(w[25]) / decay)) - 1) * days) / fast) ** decay
  const slowRecall =
    (1 +
      ((w[26] ** (-1 / w[24]) - 1) * Math.exp((d - 5) * (w[32] - 0.3)) * days) / slow) **
    -w[24]
  const a = w[27] * fast ** -w[29]
  const b = w[28] * slow ** w[30] * Math.exp((d - 5) * (w[31] - 0.5))
  const recall = ((a * fastRecall + b * slowRecall) / (a + b)) * (1 - 2e-5) + 1e-5
  function stability(s: number, r: number, i: 7 | 15) {
    const failure = w[i + 3]! * ((s + 1) ** w[i + 4]! - 1) * Math.exp((1 - r) * w[i + 5]!)
    const bonus = grade === 2 ? w[i + 6]! : grade === 4 ? w[i + 7]! : 1
    const increase =
      Math.exp(w[i] - 1.5) *
      (11 - d) *
      s ** -w[i + 1]! *
      (Math.exp((1 - r) * w[i + 2]!) - 1) *
      bonus
    return grade === 1 ? Math.min(s, failure) : s * (1 + increase)
  }
  const next = stability(slow, recall, 7)
  const trace = stability(fast, fastRecall, 15)
  const delta = w[6] * (3 - grade) * (grade === 1 ? recall + 0.1 : 1)
  return {
    slow: clamp(round(next), 1e-4, 36500),
    fast: clamp(round(grade === 1 ? Math.min(trace, next * 0.8) : trace), 1e-4, 36500),
    difficulty: clamp(
      round(0.01 * initial(4) + 0.99 * (d + ((10 - d) * delta) / 9)),
      1,
      10,
    ),
  }
}

function checkReference(card: Memory, expected: Memory) {
  expect(card.slow).toBeCloseTo(expected.slow, 5)
  expect(card.fast).toBeCloseTo(expected.fast, 5)
  expect(card.difficulty).toBeCloseTo(expected.difficulty, 6)
}

it.each(['FSRS-6', 'FSRS-7'] as const)(
  '%s keeps valid memory and future due dates across random histories',
  async (fsrsVersion) => {
    const scheduler = await createScheduler({
      ...DEFAULT_DECK_CONFIG,
      fsrsVersion,
      enableFuzz: false,
    })
    const review = fc.tuple(
      fc.constantFrom(...RATINGS),
      fc.integer({ min: 1, max: 90000 }),
    )
    await fc.assert(
      fc.property(fc.array(review, { minLength: 30, maxLength: 30 }), (history) => {
        let card = makeCard({ due: Date.UTC(2025, 0, 1) })
        let now = Date.UTC(2025, 0, 1)
        let expected: Memory | undefined
        for (const [grade, minutes] of history) {
          now += minutes * MINUTE_MS
          card = scheduler.review(card, grade, now).card
          expect(card.due).toBeGreaterThan(now)
          expect(card.stability).toBeGreaterThan(0)
          expect(card.difficulty).toBeGreaterThanOrEqual(1)
          expect(card.difficulty).toBeLessThanOrEqual(10)
          if (fsrsVersion === 'FSRS-7') {
            expected = step(expected, (minutes * MINUTE_MS) / DAY_MS, grade)
            checkReference(
              {
                slow: card.stability,
                fast: card.stabilityFast!,
                difficulty: card.difficulty,
              },
              expected,
            )
          }
        }
      }),
      { seed: 20261216, numRuns: 200 },
    )
  },
)

it('can return to FSRS-7 after answering with trained FSRS-6 weights', async () => {
  const six = await createScheduler({ ...DEFAULT_DECK_CONFIG, fsrsVersion: 'FSRS-6' })
  const seven = await createScheduler(DEFAULT_DECK_CONFIG)
  const first = seven.review(makeCard({ due: DAY_MS }), 3, DAY_MS).card
  const trained = six.review(first, 3, first.due).card
  expect(trained.stabilityFast).toBeUndefined()
  expect(seven.review(trained, 3, trained.due).card.stabilityFast).toBeGreaterThan(0)
})
