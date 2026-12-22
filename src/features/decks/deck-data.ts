import { db } from '@/db/db'
import { listDecks, readDeckConfig } from '@/db/repositories'
import type { Card, Deck, ID, ReviewLog } from '@/db/types'
import { buildDeckTree, type DeckNode, flattenTree, subtreeIds } from '@/lib/deck-tree'
import { learningDayStart } from '@/lib/time'
import { DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import { buildQueue, type QueueCounts } from '@/scheduler/queue'

export interface DeckSummary {
  deck: Deck
  /** Cards in this deck and the decks inside it. */
  totalCards: number
  /** Today's counts for reviewing this deck, which includes the decks inside it. */
  counts: QueueCounts
  nextStudyAt: number | null
}

/**
 * Active cards in any of these decks. One read per deck: `anyOf` would walk the index a
 * record at a time, which is several times slower on a large collection.
 */
export async function listCardsInDecks(ids: readonly ID[]): Promise<Card[]> {
  const lists = await Promise.all(
    [...new Set(ids)].map((id) => db.cards.where('deckId').equals(id).toArray()),
  )
  return lists.flat().filter((card) => card.deletedAt === undefined)
}

/** Today's review logs for any of these decks. */
export async function listTodayLogsInDecks(
  ids: readonly ID[],
  now: number,
): Promise<ReviewLog[]> {
  const dayStart = learningDayStart(now, DEFAULT_ROLLOVER_HOUR)
  const idSet = new Set(ids)
  const logs = await db.reviewLogs.where('reviewedAt').aboveOrEqual(dayStart).toArray()
  return logs.filter((log) => idSet.has(log.deckId))
}

async function summarize(
  deck: Deck,
  cards: readonly Card[],
  todayLogs: readonly ReviewLog[],
  now: number,
): Promise<DeckSummary> {
  const config = await readDeckConfig(deck.configId)
  const { counts, nextStudyAt } = buildQueue({
    cards,
    todayLogs,
    limits: config,
    order: { new: config.newCardOrder, review: config.reviewCardOrder },
    now,
  })
  return { deck, totalCards: cards.length, counts, nextStudyAt }
}

/** One deck's counts, including the decks inside it. Read-only, so safe in `useLiveQuery`. */
export async function summarizeDeck(deck: Deck, now: number): Promise<DeckSummary> {
  const ids = subtreeIds(await listDecks(), deck.id)
  const scope = ids.length > 0 ? ids : [deck.id]
  const [cards, todayLogs] = await Promise.all([
    listCardsInDecks(scope),
    listTodayLogsInDecks(scope, now),
  ])
  return summarize(deck, cards, todayLogs, now)
}

export interface DeckOverview {
  roots: DeckNode[]
  summaries: Map<ID, DeckSummary>
}

/** Every deck as a tree, with each deck's counts. Reads all cards once. */
export async function loadDeckOverview(now: number): Promise<DeckOverview> {
  const decks = await listDecks()
  const ids = decks.map((deck) => deck.id)
  const [cards, todayLogs] = await Promise.all([
    listCardsInDecks(ids),
    listTodayLogsInDecks(ids, now),
  ])
  const roots = buildDeckTree(decks)
  const summaries = new Map<ID, DeckSummary>()
  for (const node of flattenTree(roots)) {
    const scope = new Set(flattenTree([node]).map((item) => item.deck.id))
    summaries.set(
      node.deck.id,
      await summarize(
        node.deck,
        cards.filter((card) => scope.has(card.deckId)),
        todayLogs.filter((log) => scope.has(log.deckId)),
        now,
      ),
    )
  }
  return { roots, summaries }
}
