import { CardState, type Card, type DeckConfig, type ReviewLog } from '@/db/types'
import { learningDayStart } from '@/lib/time'
import { dayOffset } from '@/lib/stats'
import { DEFAULT_DECK_CONFIG, DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import { getScheduler } from '@/scheduler/fsrs'

export function localDate(time: number) {
  const date = new Date(time)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function examTime(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN
  const time = new Date(date + 'T09:00:00').getTime()
  return localDate(time) === date ? time : NaN
}

export function examPace(
  cards: Card[],
  todayLogs: ReviewLog[],
  now: number,
  exam: number,
  dailyLimit: number,
) {
  const days = Math.max(1, dayOffset(exam, now, DEFAULT_ROLLOVER_HOUR))
  const unseen = cards.filter(
    (c) => c.deletedAt === undefined && !c.suspended && c.state === CardState.New,
  ).length
  const dayStart = learningDayStart(now, DEFAULT_ROLLOVER_HOUR)
  const done = new Set(
    todayLogs
      .filter((log) => log.before.state === CardState.New && log.reviewedAt >= dayStart)
      .map((log) => log.cardId),
  ).size
  // Fix today's target from the morning workload so it doesn't fall after each answer.
  const target = Math.ceil((unseen + done) / days)
  return {
    target,
    remaining: Math.max(0, target - done),
    limit: Math.min(target, dailyLimit),
  }
}

export async function recallForecast(
  cards: Card[],
  configs: Map<string, DeckConfig>,
  now: number,
  exam: number,
) {
  const learned = cards.filter(
    (card) => !card.suspended && card.deletedAt === undefined && card.lastReview !== null,
  )
  if (!learned.length || !Number.isFinite(exam)) return []
  const decks = [...new Set(learned.map((card) => card.deckId))]
  const models = new Map(
    await Promise.all(
      decks.map(
        async (id) =>
          [id, await getScheduler(configs.get(id) ?? DEFAULT_DECK_CONFIG)] as const,
      ),
    ),
  )
  const steps = Math.max(0, Math.min(6, dayOffset(exam, now, 0)))
  return Array.from({ length: steps + 1 }, (_, index) => {
    const time = steps
      ? now + Math.round(((exam - now) * index) / steps)
      : Math.max(now, exam)
    const sum = learned.reduce(
      (total, card) => total + models.get(card.deckId)!.retrievability(card, time),
      0,
    )
    return { time, percent: Math.round((sum * 100) / learned.length) }
  })
}
