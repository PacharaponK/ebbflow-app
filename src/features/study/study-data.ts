import { db } from '@/db/db'
import { listDecks, readDeckConfig } from '@/db/repositories'
import { CardState, type Deck } from '@/db/types'
import { listCardsInDecks, listTodayLogsInDecks } from '@/features/decks/deck-data'
import { buildDeckTree, flattenTree } from '@/lib/deck-tree'
import { answerTimes } from '@/lib/stats'
import { DAY_MS } from '@/lib/time'
import { DEFAULT_ROLLOVER_HOUR, LEARN_AHEAD_MS } from '@/scheduler/defaults'
import { buildQueue } from '@/scheduler/queue'
import { examPace, examTime, recallForecast } from './exam'

async function loadStudyData(now: number) {
  const decks = await listDecks()
  const ids = decks.map((deck) => deck.id)
  const configIds = [...new Set(decks.map((deck) => deck.configId))]
  const [cards, logs, configs] = await Promise.all([
    listCardsInDecks(ids),
    listTodayLogsInDecks(ids, now),
    Promise.all(configIds.map((id) => readDeckConfig(id))),
  ])
  // readDeckConfig can return the default config under a different ID.
  const byId = new Map(configIds.map((id, i) => [id, configs[i]!]))
  const configByDeck = new Map(decks.map((deck) => [deck.id, byId.get(deck.configId)!]))
  return { decks, cards, logs, configs, configByDeck }
}

export function selectedGroups(decks: Deck[], selected: string[]) {
  const ids = new Set(selected)
  return flattenTree(buildDeckTree(decks))
    .filter((node) => {
      if (!ids.has(node.deck.id)) return false
      for (let parent = node.parent; parent; parent = parent.parent)
        if (ids.has(parent.deck.id)) return false
      return true
    })
    .map((node) => ({
      deck: node.deck,
      ids: flattenTree([node]).map((item) => item.deck.id),
    }))
}

export async function loadPracticeData(now: number) {
  const [data, notes] = await Promise.all([loadStudyData(now), db.notes.toArray()])
  return {
    ...data,
    notes: new Map(
      notes.filter((note) => note.deletedAt === undefined).map((note) => [note.id, note]),
    ),
  }
}

export interface ExamPlan {
  name: string
  date: string
  decks: string[]
}

export async function loadExam(plan: ExamPlan, now: number) {
  const data = await loadStudyData(now)
  const groups = selectedGroups(data.decks, plan.decks)
  const selected = new Set(groups.flatMap((group) => group.ids))
  const cards = data.cards.filter((card) => selected.has(card.deckId) && !card.suspended)
  const exam = examTime(plan.date)
  const batches = groups.map(({ deck, ids }) => {
    const scope = new Set(ids)
    const pool = cards.filter((card) => scope.has(card.deckId))
    const todayLogs = data.logs.filter((log) => scope.has(log.deckId))
    const config = data.configByDeck.get(deck.id)!
    const pace = examPace(pool, todayLogs, now, exam, config.newPerDay)
    const queue = buildQueue({
      cards: pool,
      todayLogs,
      now,
      limits: { newPerDay: pace.limit, reviewsPerDay: config.reviewsPerDay },
      order: { new: config.newCardOrder, review: config.reviewCardOrder },
    })
    return {
      deck,
      pace,
      counts: queue.counts,
      ready: queue.cards.length,
      waiting:
        queue.nextLearningDue === null ? null : queue.nextLearningDue - LEARN_AHEAD_MS,
    }
  })
  const recent = await db.reviewLogs
    .where('reviewedAt')
    .between(now - 30 * DAY_MS, now, true, true)
    .toArray()
  const sample = recent.filter((log) => selected.has(log.deckId) && log.durationMs > 0)
  const mean = answerTimes(sample, now, 30, DEFAULT_ROLLOVER_HOUR).mean
  return {
    batches,
    total: cards.length,
    studied: cards.filter((c) => c.state !== CardState.New).length,
    remaining: batches.reduce((sum, b) => sum + b.pace.remaining, 0),
    reviews: batches.reduce((sum, b) => sum + b.counts.review + b.counts.learning, 0),
    mean,
    forecast: await recallForecast(cards, data.configByDeck, now, exam),
    missing: plan.decks.some((id) => !data.configByDeck.has(id)),
  }
}
