import { Dexie, type Table } from 'dexie'
import type { Card, Deck, DeckConfig, ID, Note, ReviewLog } from './types'

export interface MediaAsset {
  id: ID
  name: string
  blob: Blob
  mime: string
}

export const DEFAULT_CONFIG_ID: ID = 'default'

/**
 * Local IndexedDB database for Ebbflow.
 * Always add schema changes in a new `version(n)` block; never modify existing versions.
 */
export class EbbflowDB extends Dexie {
  decks!: Table<Deck, ID>
  deckConfigs!: Table<DeckConfig, ID>
  notes!: Table<Note, ID>
  cards!: Table<Card, ID>
  reviewLogs!: Table<ReviewLog, ID>
  media!: Table<MediaAsset, ID>

  constructor(name = 'ebbflow') {
    super(name)
    this.version(1).stores({
      decks: 'id, name, updatedAt',
      deckConfigs: 'id',
      notes: 'id, deckId, *tags, updatedAt',
      cards: 'id, noteId, deckId, [deckId+state], [deckId+due], due, state, updatedAt',
      reviewLogs: 'id, cardId, deckId, reviewedAt, [deckId+reviewedAt]',
      media: 'id, name',
    })
  }
}

export const db = new EbbflowDB()
