import {
  listCardsByDeck,
  listDecks,
  listTodayLogsByDeck,
  readDeckConfig,
} from '@/db/repositories'
import type { Deck } from '@/db/types'
import { buildQueue, type QueueCounts } from '@/scheduler/queue'

export interface DeckSummary {
  deck: Deck
  totalCards: number
  counts: QueueCounts
}

/** Today's due counts for one deck. Read-only, so it is safe inside `useLiveQuery`. */
export async function summarizeDeck(deck: Deck, now: number): Promise<DeckSummary> {
  const [config, cards, todayLogs] = await Promise.all([
    readDeckConfig(deck.configId),
    listCardsByDeck(deck.id),
    listTodayLogsByDeck(deck.id, now),
  ])
  const { counts } = buildQueue({ cards, todayLogs, limits: config, now })
  return { deck, totalCards: cards.length, counts }
}

export async function loadDeckSummaries(now: number): Promise<DeckSummary[]> {
  const decks = await listDecks()
  return Promise.all(decks.map((deck) => summarizeDeck(deck, now)))
}
