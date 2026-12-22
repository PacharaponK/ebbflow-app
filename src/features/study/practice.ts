import { Rating, type Card, type ReviewLog } from '@/db/types'

export type Answer = Pick<ReviewLog, 'cardId' | 'rating' | 'durationMs'>

export function sessionSummary(answers: Answer[]) {
  const counts = {
    [Rating.Again]: 0,
    [Rating.Hard]: 0,
    [Rating.Good]: 0,
    [Rating.Easy]: 0,
  }
  const missed = new Set<string>()
  let durationMs = 0
  for (const answer of answers) {
    counts[answer.rating]++
    durationMs += answer.durationMs
    if (answer.rating === Rating.Again) missed.add(answer.cardId)
  }
  return {
    cards: new Set(answers.map((a) => a.cardId)).size,
    passed: answers.length
      ? Math.round((100 * (answers.length - counts[Rating.Again])) / answers.length)
      : 0,
    durationMs,
    counts,
    missed: [...missed],
  }
}

export function practiceCandidates(cards: Card[], todayLogs: ReviewLog[], now: number) {
  const all = cards.filter(
    (c) => c.deletedAt === undefined && !c.suspended && (c.buriedUntil ?? 0) <= now,
  )
  const missed = new Set(sessionSummary(todayLogs).missed)
  return {
    all,
    weak: all.filter((c) => c.lapses >= 2),
    missed: all.filter((c) => missed.has(c.id)),
  }
}

export function sampleCards(cards: Card[], limit: number) {
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result.slice(0, limit)
}
