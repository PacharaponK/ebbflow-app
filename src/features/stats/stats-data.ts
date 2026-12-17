import { useEffect, useState } from 'react'
import { db, DEFAULT_CONFIG_ID, type EbbflowDB } from '@/db/db'
import { listDecks } from '@/db/repositories'
import type { Card, Deck, DeckConfig, ID, ReviewLog } from '@/db/types'
import { subtreeIds } from '@/lib/deck-tree'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { getScheduler } from '@/scheduler/fsrs'

export interface StatsData {
  decks: Deck[]
  /** The cards in scope: one deck and the decks inside it, or every deck. */
  cards: Card[]
  /**
   * Their answers since `since`. A card's history follows the card when it moves to
   * another deck.
   */
  logs: ReviewLog[]
  configs: DeckConfig[]
}

/**
 * Read-only, so safe in `useLiveQuery`. `deckId` null means every deck not in the bin.
 * Answers before `since` are left out: the page shows a year at most, and a long history
 * imported from Anki can hold many times that.
 */
export async function loadStatsData(
  deckId: ID | null,
  since: number,
  database: EbbflowDB = db,
): Promise<StatsData> {
  const [decks, allCards, allLogs, configs] = await Promise.all([
    listDecks(database),
    database.cards.toArray(),
    readLogsSince(since, database),
    database.deckConfigs.toArray(),
  ])
  // Decks in the bin are left out, with their cards and answers.
  const scope = new Set(
    deckId === null ? decks.map((deck) => deck.id) : subtreeIds(decks, deckId),
  )
  const cardDeck = new Map(allCards.map((card) => [card.id, card.deckId]))
  return {
    decks,
    cards: allCards.filter((card) => scope.has(card.deckId)),
    logs: allLogs.filter((log) => scope.has(cardDeck.get(log.cardId) ?? log.deckId)),
    configs,
  }
}

/**
 * The answers given since `since`. Read as the whole table and filtered here: reading by
 * the date index fetches answers one at a time, about four times slower per answer (timed
 * with 141,000 answers over three years), so it only pays for histories of five years or
 * more.
 */
async function readLogsSince(since: number, database: EbbflowDB): Promise<ReviewLog[]> {
  const logs = await database.reviewLogs.toArray()
  return logs.filter((log) => log.reviewedAt >= since)
}

/**
 * Each card's chance of recall at `now`, from the scheduler of its deck's settings.
 * Undefined until the schedulers have loaded.
 */
export function useRecall(
  data: StatsData | undefined,
  now: number,
): ((card: Card) => number) | undefined {
  const [recall, setRecall] = useState<{
    data: StatsData
    of: (card: Card) => number
  }>()

  useEffect(() => {
    if (!data) return
    let cancelled = false
    const configById = new Map(data.configs.map((config) => [config.id, config]))
    const deckConfig = new Map(data.decks.map((deck) => [deck.id, deck.configId]))
    const configFor = (card: Card): DeckConfig =>
      configById.get(deckConfig.get(card.deckId) ?? DEFAULT_CONFIG_ID) ??
      configById.get(DEFAULT_CONFIG_ID) ?? {
        id: DEFAULT_CONFIG_ID,
        ...DEFAULT_DECK_CONFIG,
        updatedAt: 0,
      }
    const configs = new Map(data.cards.map((card) => [card.id, configFor(card)]))
    const distinct = [...new Set(configs.values())]
    void Promise.all(distinct.map((config) => getScheduler(config))).then(
      (schedulers) => {
        if (cancelled) return
        const byConfig = new Map(distinct.map((config, i) => [config, schedulers[i]!]))
        const values = new Map(
          data.cards.map((card) => [
            card.id,
            byConfig.get(configs.get(card.id)!)!.retrievability(card, now),
          ]),
        )
        setRecall({ data, of: (card) => values.get(card.id) ?? 0 })
      },
    )
    return () => {
      cancelled = true
    }
  }, [data, now])

  return recall && recall.data === data ? recall.of : undefined
}
