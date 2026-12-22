import { Rating } from '@/db/types'
import { examPace, examTime, recallForecast } from '@/features/study/exam'
import { practiceCandidates, sessionSummary } from '@/features/study/practice'
import { makeCard, makeLog, makeReviewCard } from './fixtures'

const now = new Date(2026, 11, 21, 12).getTime()

describe('exam planning', () => {
  it('spreads unseen cards across remaining study days and credits work already done', () => {
    const cards = Array.from({ length: 10 }, () => makeCard())
    const exam = examTime('2026-12-24')
    expect(examPace(cards, [], now, exam, 20)).toMatchObject({
      target: 4,
      remaining: 4,
      limit: 4,
    })
    const logs = cards.slice(0, 3).map((card) => makeLog(card, now))
    expect(examPace(cards.slice(3), logs, now, exam, 20).remaining).toBe(1)
    expect(examPace(cards, [], now, examTime('2026-12-23'), 3)).toMatchObject({
      target: 5,
      remaining: 5,
      limit: 3,
    })
    expect(examPace(cards, [], now, examTime('2026-12-21'), 20).remaining).toBe(10)
  })

  it('rejects invalid calendar dates and excludes suspended cards from the workload', () => {
    expect(examTime('2026-02-30')).toBeNaN()
    expect(examTime('')).toBeNaN()
    expect(examPace([makeCard({ suspended: true })], [], now, now, 20).target).toBe(0)
  })

  it('projects only studied cards with their own schedulers', async () => {
    const card = makeReviewCard(now)
    const until = examTime('2026-12-24')
    const points = await recallForecast([card, makeCard()], new Map(), now, until)
    expect(points[0]?.time).toBe(now)
    expect(points.at(-1)?.time).toBe(until)
    expect(points[0]!.percent).toBeGreaterThan(50)
    expect(points.at(-1)!.percent).toBeLessThan(points[0]!.percent)
    expect(await recallForecast([makeCard()], new Map(), now, until)).toEqual([])
  })
})

describe('practice', () => {
  const weak = makeReviewCard(now, { lapses: 2 })
  const missed = makeCard()
  const cards = [
    weak,
    missed,
    makeCard({ suspended: true }),
    makeCard({ buriedUntil: now + 1000 }),
    makeCard({ deletedAt: now }),
  ]
  const logs = [makeLog(missed, now, Rating.Again), makeLog(missed, now, Rating.Easy)]
  it('keeps each eligible card once and distinguishes failed answers from hard ones', () => {
    const pool = practiceCandidates(cards, logs, now)
    expect(pool.all).toEqual([weak, missed])
    expect(pool.weak).toEqual([weak])
    expect(pool.missed).toEqual([missed])
  })
  it('counts answers separately from cards and deduplicates retries', () => {
    expect(
      sessionSummary([...logs, ...logs, makeLog(weak, now, Rating.Hard)]),
    ).toMatchObject({
      cards: 2,
      passed: 60,
      durationMs: 25000,
      missed: [missed.id],
    })
  })
})
