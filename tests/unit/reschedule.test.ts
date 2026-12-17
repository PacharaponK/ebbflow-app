import { db } from '@/db/db'
import { applyReschedule, recordReview, undoReschedule } from '@/db/repositories'
import { CardState, Rating } from '@/db/types'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'
import { dueBy, planReschedule } from '@/scheduler/optimizer/reschedule'
import { simulateHistory, TRUE_WEIGHTS } from '../support/simulate-history'
import { makeCard, makeReviewCard } from './fixtures'

const T = Date.UTC(2026, 0, 5)
const DAY = 86_400_000
const noFuzz = { ...DEFAULT_DECK_CONFIG, enableFuzz: false }

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('planReschedule', () => {
  it('changes nothing when the settings are the ones the cards were scheduled with', async () => {
    const { cards, logs } = await simulateHistory({ deckId: 'd', start: T, days: 40 })
    const plan = planReschedule(cards, logs, await createScheduler(noFuzz))
    expect(plan.changes).toEqual([])
    expect(plan.skipped).toBe(0)
  })

  it('replays every studied card with new weights, and leaves unreplayable ones', async () => {
    const { cards, logs } = await simulateHistory({ deckId: 'd', start: T, days: 40 })
    const imported = makeReviewCard(T + 50 * DAY, { lastReview: T + 30 * DAY })
    const resetCard = makeCard({ id: cards[0]!.id }) // reset to new since its answers
    const all = [resetCard, ...cards.slice(1), imported, makeCard()]
    const studied = all.filter((card) => card.state !== CardState.New)

    const tuned = await createScheduler({
      ...noFuzz,
      fsrsVersion: 'FSRS-6',
      weights: [...TRUE_WEIGHTS],
    })
    const plan = planReschedule(all, logs, tuned)

    expect(plan.skipped).toBe(1) // the imported card
    expect(plan.changes.length).toBeGreaterThan(studied.length * 0.8)
    for (const { before, after } of plan.changes) {
      expect(after.id).toBe(before.id)
      expect(after.noteId).toBe(before.noteId)
      expect(after.lastReview).toBe(before.lastReview)
      expect(after.reps).toBe(before.reps)
      // Lapses follow the replay: new weights can end learning sooner or later.
      expect(after.lapses).toBeLessThanOrEqual(after.reps)
      expect(after.stabilityFast).toBeUndefined() // FSRS-6 has none
    }
    expect(plan.changes.some((c) => c.after.due !== c.before.due)).toBe(true)

    const dayEnd = T + 41 * DAY
    const due = dueBy(plan, all, dayEnd)
    expect(due.before).toBe(studied.filter((card) => card.due < dayEnd).length)
  })
})

describe('applyReschedule and undoReschedule', () => {
  it('stores the new schedule and puts back the cards not answered since', async () => {
    const scheduler = await createScheduler(noFuzz)
    const a = makeReviewCard(T + 3 * DAY)
    const b = makeReviewCard(T + 4 * DAY)
    await db.cards.bulkAdd([a, b])
    const changes = [
      { before: a, after: { ...a, due: T + 9 * DAY, stability: 12 } },
      { before: b, after: { ...b, due: T + 8 * DAY, stability: 11 } },
    ]

    const appliedAt = await applyReschedule(changes, T + DAY)
    expect((await db.cards.get(a.id))?.due).toBe(T + 9 * DAY)
    expect((await db.cards.get(b.id))?.stability).toBe(11)

    // b is answered after the reschedule: undo keeps that answer.
    const current = (await db.cards.get(b.id))!
    await recordReview({
      card: current,
      rating: Rating.Good,
      scheduler,
      now: T + 2 * DAY,
      durationMs: 1000,
    })

    expect(await undoReschedule(changes, appliedAt)).toBe(1)
    expect(await db.cards.get(a.id)).toEqual({ ...a, updatedAt: expect.any(Number) })
    expect((await db.cards.get(b.id))?.lastReview).toBe(T + 2 * DAY)
    expect(await db.reviewLogs.count()).toBe(1)
  })
})
