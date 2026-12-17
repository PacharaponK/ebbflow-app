import { db } from '@/db/db'
import { listDecks } from '@/db/repositories'
import type { Card, Deck, ID, Note } from '@/db/types'
import { renderCloze, revealClozes } from '@/lib/cloze'
import { previewText, searchableText, stripSounds } from '@/lib/html'
import type { BrowseRow } from './card-search'

export interface BrowseData {
  rows: BrowseRow[]
  decks: Deck[]
}

/** Every active card with its note and deck. Read-only, so safe inside `useLiveQuery`. */
export async function loadBrowseData(): Promise<BrowseData> {
  const [decks, notes, cards] = await Promise.all([
    listDecks(),
    db.notes.toArray(),
    db.cards.toArray(),
  ])
  const deckById = new Map(decks.map((deck) => [deck.id, deck]))
  const noteById = new Map<ID, { note: Note; text: string }>()
  for (const note of notes) {
    if (note.deletedAt !== undefined) continue
    noteById.set(note.id, { note, text: searchText(note) })
  }

  const rows: BrowseRow[] = []
  for (const card of cards) {
    if (card.deletedAt !== undefined) continue
    const entry = noteById.get(card.noteId)
    const deck = deckById.get(card.deckId)
    if (!entry || !deck) continue
    rows.push({ card, note: entry.note, deck, text: entry.text })
  }
  return { rows, decks }
}

function searchText(note: Note): string {
  return Object.entries(note.fields)
    .map(([name, html]) =>
      searchableText(stripSounds(name === 'Text' ? revealClozes(html) : html)),
    )
    .join('\n')
    .toLocaleLowerCase()
}

/** What the card asks and answers, as one-line text for the list. */
export function cardPreview(
  note: Note,
  card: Card,
): { question: string; answer: string } {
  if (note.type === 'cloze') {
    return {
      question: previewText(renderCloze(note.fields.Text ?? '', card.ordinal, 'front')),
      answer: previewText(note.fields.Extra ?? ''),
    }
  }
  const front = previewText(note.fields.Front ?? '')
  const back = previewText(note.fields.Back ?? '')
  return card.ordinal === 1
    ? { question: back, answer: front }
    : { question: front, answer: back }
}
