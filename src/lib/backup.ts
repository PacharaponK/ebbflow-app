import { db, type EbbflowDB } from '@/db/db'
import type { Card, Deck, DeckConfig, Note, ReviewLog } from '@/db/types'

/** v1: note fields are plain text. v2: note fields are HTML (rich-text editor). */
export interface BackupPayload {
  version: 2
  exportedAt: string
  decks: Deck[]
  deckConfigs: DeckConfig[]
  notes: Note[]
  cards: Card[]
  reviewLogs: ReviewLog[]
}

/**
 * Asks the browser for persistent storage so IndexedDB is less likely to be evicted.
 * Safe no-op in browsers or test environments without `navigator.storage.persist`.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  try {
    if (navigator.storage.persisted && (await navigator.storage.persisted())) {
      return true
    }
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** Collects all active (non-deleted) decks, notes, cards, configs, and review logs. */
export async function buildBackupPayload(
  database: EbbflowDB = db,
): Promise<BackupPayload> {
  const [allDecks, deckConfigs, allNotes, allCards, allLogs] = await Promise.all([
    database.decks.toArray(),
    database.deckConfigs.toArray(),
    database.notes.toArray(),
    database.cards.toArray(),
    database.reviewLogs.toArray(),
  ])

  const decks = allDecks.filter((deck) => deck.deletedAt === undefined)
  const activeDeckIds = new Set(decks.map((deck) => deck.id))

  const notes = allNotes.filter(
    (note) => note.deletedAt === undefined && activeDeckIds.has(note.deckId),
  )
  const activeNoteIds = new Set(notes.map((note) => note.id))

  const cards = allCards.filter(
    (card) =>
      card.deletedAt === undefined &&
      activeDeckIds.has(card.deckId) &&
      activeNoteIds.has(card.noteId),
  )
  const activeCardIds = new Set(cards.map((card) => card.id))

  const reviewLogs = allLogs.filter((log) => activeCardIds.has(log.cardId))

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    decks,
    deckConfigs,
    notes,
    cards,
    reviewLogs,
  }
}

/** Downloads a JSON backup of the active collection to the user's device. */
export async function downloadBackup(
  database: EbbflowDB = db,
): Promise<{ deckCount: number; cardCount: number }> {
  const payload = await buildBackupPayload(database)
  const json = JSON.stringify(payload, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const dateStamp = payload.exportedAt.slice(0, 10)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `ebbflow-backup-${dateStamp}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  return {
    deckCount: payload.decks.length,
    cardCount: payload.cards.length,
  }
}
