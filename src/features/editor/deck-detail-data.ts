import { getDeck, listNotesByDeck } from '@/db/repositories'
import type { ID, Note } from '@/db/types'
import { type DeckSummary, summarizeDeck } from '@/features/decks/deck-data'

export interface DeckDetail {
  summary: DeckSummary
  notes: Note[]
}

/** A deck with its notes and due counts; null when the deck does not exist. */
export async function loadDeckDetail(
  deckId: ID,
  now: number,
): Promise<DeckDetail | null> {
  const deck = await getDeck(deckId)
  if (!deck) return null
  const [summary, notes] = await Promise.all([
    summarizeDeck(deck, now),
    listNotesByDeck(deckId),
  ])
  return { summary, notes }
}
