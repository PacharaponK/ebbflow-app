import { Dexie, type Table } from 'dexie'
import { textToHtml } from '@/lib/html'
import type { Card, Deck, DeckConfig, ID, Note, ReviewLog } from './types'

export interface MediaAsset {
  id: ID
  name: string
  blob: Blob
  mime: string
}

// Lives in types.ts so code without the database (the import worker) can use it.
export { DEFAULT_CONFIG_ID } from './types'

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
  undo!: Table<{ id: ID; updatedAt: number }, ID>
  syncMeta!: Table<{ key: string; stamp: number }, string>
  syncState!: Table<{ id: 'local'; owner: ID; cursor: string; enabled: boolean }, string>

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
    // v2: note fields hold HTML (rich-text editor). Convert v1's plain-text fields.
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table<Note, ID>('notes')
          .toCollection()
          .modify((note) => {
            note.fields = Object.fromEntries(
              Object.entries(note.fields).map(([key, value]) => [key, textToHtml(value)]),
            )
          }),
      )
    this.version(3).stores({ undo: 'id', syncMeta: 'key', syncState: 'id' })
  }
}

export const db = new EbbflowDB()
