import { CardState } from '@/db/types'
import { MINUTE_MS } from '@/lib/time'
import {
  buildQueue,
  interleave,
  repeatsImmediately,
  type QueueInput,
} from '@/scheduler/queue'
import { makeCard, makeLog, makeReviewCard } from './fixtures'

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 0, day, hour, minute).getTime()

const NOW = at(10, 12) // learning day runs 10 Jan 04:00 → 11 Jan 04:00

const queue = (input: Partial<QueueInput>) =>
  buildQueue({
    cards: [],
    todayLogs: [],
    limits: { newPerDay: 20, reviewsPerDay: 200 },
    now: NOW,
    ...input,
  })

const ids = (cards: { id: string }[]) => cards.map((c) => c.id)

const learning = (id: string, due: number) =>
  makeCard({ id, due, state: CardState.Learning, scheduleStatus: 'learning' })

describe('buildQueue', () => {
  it('is empty with no cards', () => {
    expect(queue({})).toEqual({
      cards: [],
      counts: { new: 0, learning: 0, review: 0 },
      nextLearningDue: null,
      nextStudyAt: null,
    })
  })

  it('shows the first real opening after daily limits, burial and rollover', () => {
    const later = makeReviewCard(at(14, 15))
    const hidden = makeReviewCard(at(11, 9), { suspended: true })
    const buried = makeCard({ buriedUntil: at(12, 10) })
    expect(queue({ cards: [later, hidden] }).nextStudyAt).toBe(at(14, 4))
    expect(queue({ cards: [hidden, buried, later] }).nextStudyAt).toBe(at(12, 10))
    expect(queue({ cards: [hidden] }).nextStudyAt).toBeNull()
    const first = makeCard()
    expect(
      queue({
        cards: [makeCard()],
        todayLogs: [makeLog(first, NOW)],
        limits: { newPerDay: 1, reviewsPerDay: 0 },
      }).nextStudyAt,
    ).toBe(at(11, 4))
    expect(queue({ cards: [learning('later', at(10, 13))] }).nextStudyAt).toBe(
      at(10, 12, 40),
    )
  })

  it('only promises immediate repetition if the next card really is this learning step', () => {
    const step = learning('again', at(10, 12, 1))
    const later = learning('later', at(10, 12, 10))
    expect(repeatsImmediately(step, NOW, [step])).toBe(true)
    expect(repeatsImmediately(step, NOW, [step, makeCard()])).toBe(false)
    expect(repeatsImmediately(step, NOW, [step, later])).toBe(true)
    expect(repeatsImmediately(later, NOW, [later, step])).toBe(false)
    expect(repeatsImmediately(learning('more', at(10, 12, 21)), NOW, [])).toBe(false)
    expect(repeatsImmediately(learning('next', at(11, 4, 1)), at(11, 3, 59), [])).toBe(
      false,
    )
  })

  it('takes reviews due before the next rollover, earliest first', () => {
    const cards = [
      makeReviewCard(at(10, 20), { id: 'tonight' }),
      makeReviewCard(at(8, 9), { id: 'overdue' }),
      makeReviewCard(at(11, 3), { id: 'before-rollover' }),
      makeReviewCard(at(11, 5), { id: 'tomorrow' }),
    ]
    const q = queue({ cards })
    expect(ids(q.cards)).toEqual(['overdue', 'tonight', 'before-rollover'])
    expect(q.counts.review).toBe(3)
  })

  it('takes new cards in creation order up to the daily limit', () => {
    const cards = [3, 1, 2, 4].map((n) => makeCard({ id: `new-${n}`, createdAt: n }))
    const q = queue({ cards, limits: { newPerDay: 3, reviewsPerDay: 200 } })
    expect(ids(q.cards)).toEqual(['new-1', 'new-2', 'new-3'])
  })

  it("subtracts today's answers from the limits, ignoring yesterday's", () => {
    const answeredNew = makeCard({ id: 'answered-new' })
    const answeredReview = makeReviewCard(at(9, 10), { id: 'answered-review' })
    const todayLogs = [
      makeLog(answeredNew, at(10, 8)),
      makeLog(answeredNew, at(10, 8, 1)), // same card again: still one new card
      makeLog(answeredReview, at(10, 9)),
      makeLog(makeCard(), at(10, 3)), // before rollover: yesterday
    ]
    const cards = [
      ...[1, 2, 3].map((n) => makeCard({ id: `new-${n}`, createdAt: n })),
      ...[1, 2, 3].map((n) => makeReviewCard(at(10, n), { id: `rev-${n}` })),
    ]
    const q = queue({ cards, todayLogs, limits: { newPerDay: 3, reviewsPerDay: 3 } })
    expect(q.counts).toEqual({ new: 2, learning: 0, review: 2 })
  })

  it('shows due learning cards first, and learning cards due soon only after the rest', () => {
    const cards = [
      makeReviewCard(at(10, 6), { id: 'review' }),
      learning('in-15-min', NOW + 15 * MINUTE_MS),
      learning('due-now', NOW),
      learning('in-1-hour', NOW + 60 * MINUTE_MS),
      makeCard({ id: 'relearn', due: NOW - MINUTE_MS, state: CardState.Relearning }),
    ]
    const q = queue({ cards })
    expect(ids(q.cards)).toEqual(['relearn', 'due-now', 'review', 'in-15-min'])
    expect(q.counts.learning).toBe(3)
    expect(q.nextLearningDue).toBe(NOW + 60 * MINUTE_MS)
  })

  it('puts a card just answered "Again" behind the other cards, then shows it once due', () => {
    const failed = learning('failed', NOW + MINUTE_MS)
    const others = [1, 2].map((n) => makeCard({ id: `new-${n}`, createdAt: n }))
    expect(ids(queue({ cards: [failed, ...others] }).cards)).toEqual([
      'new-1',
      'new-2',
      'failed',
    ])
    // A minute later it is due, so it comes first again.
    expect(
      ids(queue({ cards: [failed, ...others], now: NOW + MINUTE_MS }).cards)[0],
    ).toBe('failed')
    // With nothing else left, it is shown early rather than making you wait.
    expect(ids(queue({ cards: [failed] }).cards)).toEqual(['failed'])
  })

  it('treats a learning card scheduled on an earlier day as due all day', () => {
    // Hard on a new card at 21:00 yesterday: back at 14:00 today, ~17 hours later.
    const fromYesterday = makeCard({
      ...learning('from-yesterday', at(10, 14)),
      lastReview: at(9, 21),
    })
    // Answered this morning and due at 14:00 too: that one still waits for its time.
    const fromToday = makeCard({
      ...learning('from-today', at(10, 14)),
      lastReview: at(10, 9),
    })
    const q = queue({ cards: [fromYesterday, fromToday, makeCard({ id: 'new' })] })
    expect(ids(q.cards)).toEqual(['from-yesterday', 'new'])
    expect(q.nextLearningDue).toBe(at(10, 14))
  })

  it('skips deleted, suspended and buried cards', () => {
    const cards = [
      makeCard({ id: 'deleted', deletedAt: 1 }),
      makeCard({ id: 'suspended', suspended: true }),
      makeCard({ id: 'buried', buriedUntil: at(11, 4) }),
      makeCard({ id: 'unburied', buriedUntil: at(10, 4) }),
    ]
    expect(ids(queue({ cards }).cards)).toEqual(['unburied'])
  })

  it('shows one card per note a day', () => {
    const forward = makeCard({ id: 'fwd', noteId: 'n1', ordinal: 0 })
    const reverse = makeCard({ id: 'rev', noteId: 'n1', ordinal: 1 })
    expect(ids(queue({ cards: [forward, reverse] }).cards)).toEqual(['fwd'])

    const answered = makeLog(forward, at(10, 9))
    const learningForward = { ...forward, state: CardState.Learning, due: NOW }
    const q = queue({ cards: [learningForward, reverse], todayLogs: [answered] })
    expect(ids(q.cards)).toEqual(['fwd'])
  })

  it('interleaves new cards evenly among reviews', () => {
    const cards = [
      ...[1, 2, 3, 4].map((n) => makeReviewCard(at(10, n), { id: `R${n}` })),
      ...[1, 2].map((n) => makeCard({ id: `N${n}`, createdAt: n })),
    ]
    expect(ids(queue({ cards }).cards)).toEqual(['R1', 'N1', 'R2', 'R3', 'N2', 'R4'])
  })

  it('does not modify its input', () => {
    const cards = [makeReviewCard(at(10, 9)), makeReviewCard(at(10, 5)), makeCard()]
    const snapshot = structuredClone(cards)
    queue({ cards })
    expect(cards).toEqual(snapshot)
  })

  it('shuffles reviews deterministically per day while keeping learning priority and new order', () => {
    const dueLearning = learning('learn-now', NOW - MINUTE_MS)
    const aheadLearning = learning('learn-soon', NOW + 10 * MINUTE_MS)
    const reviews = Array.from({ length: 12 }, (_, i) =>
      makeReviewCard(at(10, 6) + i * MINUTE_MS, { id: `rev-${i + 1}` }),
    )
    const fresh = [1, 2, 3].map((n) => makeCard({ id: `new-${n}`, createdAt: n }))
    const all = [dueLearning, aheadLearning, ...reviews, ...fresh]

    const first = queue({ cards: all, order: { review: 'random', new: 'sequential' } })
    const repeat = queue({ cards: all, order: { review: 'random', new: 'sequential' } })
    const nextDay = queue({
      cards: all,
      now: at(11, 12),
      order: { review: 'random', new: 'sequential' },
    })

    // Due learning still comes first; learn-ahead stays last.
    expect(first.cards[0]!.id).toBe('learn-now')
    expect(first.cards.at(-1)!.id).toBe('learn-soon')

    // Reviews are shuffled out of due order, stay identical within the same day,
    // and get a new order the following learning day.
    const firstRevIds = ids(first.cards).filter((id) => id.startsWith('rev-'))
    const repeatRevIds = ids(repeat.cards).filter((id) => id.startsWith('rev-'))
    const nextDayRevIds = ids(nextDay.cards).filter((id) => id.startsWith('rev-'))
    expect(firstRevIds).not.toEqual(ids(reviews))
    expect(firstRevIds).toEqual(repeatRevIds)
    expect(nextDayRevIds).not.toEqual(firstRevIds)

    // New cards stayed strictly in creation order because only review shuffle was enabled.
    expect(ids(first.cards).filter((id) => id.startsWith('new-'))).toEqual([
      'new-1',
      'new-2',
      'new-3',
    ])
  })

  it('keeps the remaining shuffled backlog stable after answering cards mid-session', () => {
    const reviews = Array.from({ length: 20 }, (_, i) =>
      makeReviewCard(at(10, 6) + i * MINUTE_MS, { id: `rev-${i + 1}` }),
    )
    const start = queue({
      cards: reviews,
      limits: { newPerDay: 0, reviewsPerDay: 6 },
      order: { review: 'random' },
    })
    expect(start.cards).toHaveLength(6)

    // Answer the first picked review card; the remaining 5 cards stay identical in order.
    const answered = start.cards[0]!
    const afterAnswer = queue({
      cards: reviews.map((c) =>
        c.id === answered.id ? { ...c, due: at(15, 6), lastReview: NOW } : c,
      ),
      todayLogs: [makeLog(answered, NOW)],
      limits: { newPerDay: 0, reviewsPerDay: 6 },
      order: { review: 'random' },
    })
    expect(ids(afterAnswer.cards)).toEqual(ids(start.cards.slice(1)))
  })

  it('shuffles new cards independently and preserves sibling burying', () => {
    const fresh = Array.from({ length: 12 }, (_, i) =>
      makeCard({ id: `new-${i + 1}`, noteId: `note-${i + 1}`, createdAt: i + 1 }),
    )
    const sibling = makeCard({
      id: 'new-1-rev',
      noteId: 'note-1',
      ordinal: 1,
      createdAt: 1,
    })
    const q = queue({
      cards: [...fresh, sibling],
      limits: { newPerDay: 20, reviewsPerDay: 200 },
      order: { new: 'random', review: 'due' },
    })
    const noteIds = q.cards.map((c) => c.noteId)
    expect(new Set(noteIds).size).toBe(noteIds.length)
    expect(ids(q.cards)).not.toEqual(ids(fresh))
  })
})

describe('interleave', () => {
  it('keeps order and handles empty lists', () => {
    expect(interleave([1, 2, 3], [])).toEqual([1, 2, 3])
    expect(interleave([], ['a'])).toEqual(['a'])
    expect(interleave<number | string>([1, 2], ['a', 'b'])).toEqual([1, 'a', 2, 'b'])
  })
})
