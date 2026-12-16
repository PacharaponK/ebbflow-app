import { getDeck, listDecks, listNotesByDeck } from '@/db/repositories'
import type { Deck, ID, Note } from '@/db/types'
import { type DeckSummary, summarizeDeck } from '@/features/decks/deck-data'
import { buildDeckTree, findNode } from '@/lib/deck-tree'

export interface DeckDetail {
  summary: DeckSummary
  notes: Note[]
  /** The name inside its parent. */
  label: string
  /** Parent decks, outermost first. */
  ancestors: Deck[]
  /** Decks directly inside this one. */
  children: { deck: Deck; label: string }[]
}

/** A deck with its notes and due counts; null when the deck does not exist. */
export async function loadDeckDetail(
  deckId: ID,
  now: number,
): Promise<DeckDetail | null> {
  const deck = await getDeck(deckId)
  if (!deck) return null
  const [summary, notes, decks] = await Promise.all([
    summarizeDeck(deck, now),
    listNotesByDeck(deckId),
    listDecks(),
  ])
  const node = findNode(buildDeckTree(decks), deckId)
  const ancestors: Deck[] = []
  for (let parent = node?.parent; parent; parent = parent.parent) {
    ancestors.unshift(parent.deck)
  }
  return {
    summary,
    notes,
    label: node?.label ?? deck.name,
    ancestors,
    children: (node?.children ?? []).map((child) => ({
      deck: child.deck,
      label: child.label,
    })),
  }
}
