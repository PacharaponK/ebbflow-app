import { isBlankHtml, sanitizeHtml, textToHtml } from '@/lib/html'
import { newId } from '@/lib/id'
import { learningDayStart } from '@/lib/time'
import {
  DEFAULT_DECK_CONFIG,
  DEFAULT_ROLLOVER_HOUR,
  newCardMemory,
} from '@/scheduler/defaults'
import type { Scheduler } from '@/scheduler/types'
import { db, DEFAULT_CONFIG_ID, type EbbflowDB } from './db'
import type { Card, Deck, DeckConfig, ID, Note, Rating, ReviewLog } from './types'

export interface UndoEntry {
  cardBefore: Card
  logId: ID
}

function buildNewCard(noteId: ID, deckId: ID, ordinal: number, now: number): Card {
  return {
    ...newCardMemory(now),
    id: newId(),
    noteId,
    deckId,
    ordinal,
    reps: 0,
    lapses: 0,
    suspended: false,
    createdAt: now,
    updatedAt: now,
  }
}

function normalizeTags(tags: readonly string[] | undefined): string[] {
  if (!tags) return []
  return tags.map((tag) => tag.trim()).filter(Boolean)
}

function requireNonEmpty(value: string, message: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(message)
  return trimmed
}

/** Sanitises an HTML note field and rejects one with no visible text. */
function requireField(html: string, message: string): string {
  const clean = sanitizeHtml(html).trim()
  if (isBlankHtml(clean)) throw new Error(message)
  return clean
}

function markDeleted<T extends { deletedAt?: number; updatedAt: number }>(
  items: readonly T[],
  now: number,
): T[] {
  return items
    .filter((item) => item.deletedAt === undefined)
    .map((item) => ({ ...item, deletedAt: now, updatedAt: now }))
}

function clearDeletedAt<T extends { deletedAt?: number; updatedAt: number }>(
  items: readonly T[],
  deletedAt: number,
  now: number,
): T[] {
  return items
    .filter((item) => item.deletedAt === deletedAt)
    .map((item) => {
      const next = { ...item, updatedAt: now }
      delete next.deletedAt
      return next
    })
}

async function ensureActiveCard(
  database: EbbflowDB,
  existingCards: readonly Card[],
  noteId: ID,
  deckId: ID,
  ordinal: number,
  now: number,
): Promise<Card> {
  const found = existingCards.find((card) => card.ordinal === ordinal)
  if (!found) {
    const created = buildNewCard(noteId, deckId, ordinal, now)
    await database.cards.add(created)
    return created
  }
  if (found.deletedAt !== undefined) {
    const restored: Card = { ...found, updatedAt: now }
    delete restored.deletedAt
    await database.cards.put(restored)
    return restored
  }
  return found
}

/** Ensures the default deck configuration exists in IndexedDB and returns it. */
export async function ensureDefaultConfig(
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<DeckConfig> {
  const existing = await database.deckConfigs.get(DEFAULT_CONFIG_ID)
  if (existing) return existing

  const config: DeckConfig = {
    id: DEFAULT_CONFIG_ID,
    ...DEFAULT_DECK_CONFIG,
    updatedAt: now,
  }
  await database.deckConfigs.put(config)
  return config
}

/** Reads a deck's configuration, falling back to the default configuration if missing. */
export async function getDeckConfig(
  configId: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<DeckConfig> {
  const existing = await database.deckConfigs.get(configId)
  if (existing) return existing
  return ensureDefaultConfig(now, database)
}

/**
 * Read-only variant of `getDeckConfig` for live queries (which must not write): falls back
 * to an in-memory default when the configuration is missing.
 */
export async function readDeckConfig(
  configId: ID,
  database: EbbflowDB = db,
): Promise<DeckConfig> {
  const existing = await database.deckConfigs.get(configId)
  return existing ?? { id: DEFAULT_CONFIG_ID, ...DEFAULT_DECK_CONFIG, updatedAt: 0 }
}

export async function listDecks(database: EbbflowDB = db): Promise<Deck[]> {
  const all = await database.decks.toArray()
  return all
    .filter((deck) => deck.deletedAt === undefined)
    .toSorted((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}

export async function getDeck(
  id: ID,
  database: EbbflowDB = db,
): Promise<Deck | undefined> {
  const deck = await database.decks.get(id)
  return deck && deck.deletedAt === undefined ? deck : undefined
}

export async function createDeck(
  input: { name: string; description?: string },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<Deck> {
  const name = requireNonEmpty(input.name, 'กรุณาระบุชื่อสำรับ')
  const description = input.description?.trim() || undefined
  const config = await ensureDefaultConfig(now, database)

  const deck: Deck = {
    id: newId(),
    name,
    ...(description ? { description } : {}),
    configId: config.id,
    createdAt: now,
    updatedAt: now,
  }
  await database.decks.add(deck)
  return deck
}

/** Plain-text note content (starter decks); converted to HTML on save. */
export interface CreateDeckNoteInput {
  type: 'basic' | 'basic-reversed'
  front: string
  back: string
  tags?: string[]
}

/** Creates a deck along with initial notes and cards inside one atomic transaction. */
export async function createDeckWithNotes(
  input: {
    name: string
    description?: string
    notes: readonly CreateDeckNoteInput[]
  },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<{ deck: Deck; noteCount: number; cardCount: number }> {
  const name = requireNonEmpty(input.name, 'กรุณาระบุชื่อสำรับ')
  const description = input.description?.trim() || undefined

  const validatedNotes = input.notes.map((item) => ({
    type: item.type,
    front: textToHtml(requireNonEmpty(item.front, 'กรุณากรอกข้อความด้านหน้า')),
    back: textToHtml(requireNonEmpty(item.back, 'กรุณากรอกข้อความด้านหลัง')),
    tags: normalizeTags(item.tags),
  }))

  return database.transaction(
    'rw',
    [database.deckConfigs, database.decks, database.notes, database.cards],
    async () => {
      const config = await ensureDefaultConfig(now, database)
      const deck: Deck = {
        id: newId(),
        name,
        ...(description ? { description } : {}),
        configId: config.id,
        createdAt: now,
        updatedAt: now,
      }

      const notes: Note[] = []
      const cards: Card[] = []

      for (const [index, item] of validatedNotes.entries()) {
        const noteTime = now + index
        const note: Note = {
          id: newId(),
          deckId: deck.id,
          type: item.type,
          fields: { Front: item.front, Back: item.back },
          tags: item.tags,
          createdAt: noteTime,
          updatedAt: noteTime,
        }
        notes.push(note)
        cards.push(buildNewCard(note.id, deck.id, 0, noteTime))
        if (item.type === 'basic-reversed') {
          cards.push(buildNewCard(note.id, deck.id, 1, noteTime))
        }
      }

      await database.decks.add(deck)
      if (notes.length > 0) await database.notes.bulkAdd(notes)
      if (cards.length > 0) await database.cards.bulkAdd(cards)

      return {
        deck,
        noteCount: notes.length,
        cardCount: cards.length,
      }
    },
  )
}

export async function updateDeck(
  id: ID,
  patch: { name?: string; description?: string },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<Deck> {
  const existing = await getDeck(id, database)
  if (!existing) throw new Error('ไม่พบสำรับที่ต้องการแก้ไข')

  const name =
    patch.name !== undefined
      ? requireNonEmpty(patch.name, 'กรุณาระบุชื่อสำรับ')
      : existing.name

  const nextDescription =
    patch.description !== undefined
      ? patch.description.trim() || undefined
      : existing.description

  const updated: Deck = { ...existing, name, updatedAt: now }
  if (nextDescription) updated.description = nextDescription
  else delete updated.description

  await database.decks.put(updated)
  return updated
}

/** Soft-deletes a deck along with all of its notes and cards in one atomic transaction. */
export async function deleteDeck(
  id: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<void> {
  await database.transaction(
    'rw',
    [database.decks, database.notes, database.cards],
    async () => {
      const deck = await database.decks.get(id)
      if (deck && deck.deletedAt === undefined) {
        await database.decks.put({ ...deck, deletedAt: now, updatedAt: now })
      }

      const deletedNotes = markDeleted(
        await database.notes.where('deckId').equals(id).toArray(),
        now,
      )
      if (deletedNotes.length > 0) await database.notes.bulkPut(deletedNotes)

      const deletedCards = markDeleted(
        await database.cards.where('deckId').equals(id).toArray(),
        now,
      )
      if (deletedCards.length > 0) await database.cards.bulkPut(deletedCards)
    },
  )
}

/** Restores a deck and its notes/cards that share the same `deletedAt` timestamp. */
export async function restoreDeck(
  id: ID,
  deletedAt: number,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<boolean> {
  return database.transaction(
    'rw',
    [database.decks, database.notes, database.cards],
    async () => {
      const deck = await database.decks.get(id)
      if (!deck || deck.deletedAt !== deletedAt) return false

      const restoredDeck: Deck = { ...deck, updatedAt: now }
      delete restoredDeck.deletedAt
      await database.decks.put(restoredDeck)

      const restoredNotes = clearDeletedAt(
        await database.notes.where('deckId').equals(id).toArray(),
        deletedAt,
        now,
      )
      if (restoredNotes.length > 0) await database.notes.bulkPut(restoredNotes)

      const restoredCards = clearDeletedAt(
        await database.cards.where('deckId').equals(id).toArray(),
        deletedAt,
        now,
      )
      if (restoredCards.length > 0) await database.cards.bulkPut(restoredCards)

      return true
    },
  )
}

export async function listNotesByDeck(
  deckId: ID,
  database: EbbflowDB = db,
): Promise<Note[]> {
  const notes = await database.notes.where('deckId').equals(deckId).toArray()
  return notes
    .filter((note) => note.deletedAt === undefined)
    .toSorted((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
}

export async function createNote(
  input: {
    deckId: ID
    type: 'basic' | 'basic-reversed'
    front: string
    back: string
    tags?: string[]
  },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<{ note: Note; cards: Card[] }> {
  const front = requireField(input.front, 'กรุณากรอกข้อความด้านหน้า')
  const back = requireField(input.back, 'กรุณากรอกข้อความด้านหลัง')

  const note: Note = {
    id: newId(),
    deckId: input.deckId,
    type: input.type,
    fields: { Front: front, Back: back },
    tags: normalizeTags(input.tags),
    createdAt: now,
    updatedAt: now,
  }

  const cards: Card[] = [buildNewCard(note.id, input.deckId, 0, now)]
  if (input.type === 'basic-reversed') {
    cards.push(buildNewCard(note.id, input.deckId, 1, now))
  }

  await database.transaction('rw', [database.notes, database.cards], async () => {
    await database.notes.add(note)
    await database.cards.bulkAdd(cards)
  })

  return { note, cards }
}

export async function updateNote(
  id: ID,
  patch: {
    front?: string
    back?: string
    type?: 'basic' | 'basic-reversed'
    tags?: string[]
  },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<{ note: Note; cards: Card[] }> {
  return database.transaction('rw', [database.notes, database.cards], async () => {
    const existing = await database.notes.get(id)
    if (!existing || existing.deletedAt !== undefined) {
      throw new Error('ไม่พบโน้ตที่ต้องการแก้ไข')
    }

    const front =
      patch.front !== undefined
        ? requireField(patch.front, 'กรุณากรอกข้อความด้านหน้า')
        : (existing.fields.Front ?? '')
    const back =
      patch.back !== undefined
        ? requireField(patch.back, 'กรุณากรอกข้อความด้านหลัง')
        : (existing.fields.Back ?? '')
    const nextType =
      patch.type ?? (existing.type === 'basic-reversed' ? 'basic-reversed' : 'basic')

    const updatedNote: Note = {
      ...existing,
      type: nextType,
      fields: { ...existing.fields, Front: front, Back: back },
      tags: patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags,
      updatedAt: now,
    }
    await database.notes.put(updatedNote)

    const existingCards = await database.cards.where('noteId').equals(id).toArray()
    const activeCards: Card[] = [
      await ensureActiveCard(database, existingCards, id, existing.deckId, 0, now),
    ]

    if (nextType === 'basic-reversed') {
      activeCards.push(
        await ensureActiveCard(database, existingCards, id, existing.deckId, 1, now),
      )
    } else {
      const reverse = existingCards.find((card) => card.ordinal === 1)
      if (reverse && reverse.deletedAt === undefined) {
        await database.cards.put({ ...reverse, deletedAt: now, updatedAt: now })
      }
    }

    return {
      note: updatedNote,
      cards: activeCards.toSorted((a, b) => a.ordinal - b.ordinal),
    }
  })
}

export async function deleteNote(
  id: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<void> {
  await database.transaction('rw', [database.notes, database.cards], async () => {
    const note = await database.notes.get(id)
    if (note && note.deletedAt === undefined) {
      await database.notes.put({ ...note, deletedAt: now, updatedAt: now })
    }

    const deletedCards = markDeleted(
      await database.cards.where('noteId').equals(id).toArray(),
      now,
    )
    if (deletedCards.length > 0) await database.cards.bulkPut(deletedCards)
  })
}

export async function listCardsByDeck(
  deckId: ID,
  database: EbbflowDB = db,
): Promise<Card[]> {
  const cards = await database.cards.where('deckId').equals(deckId).toArray()
  return cards.filter((card) => card.deletedAt === undefined)
}

export async function listTodayLogsByDeck(
  deckId: ID,
  now = Date.now(),
  rolloverHour = DEFAULT_ROLLOVER_HOUR,
  database: EbbflowDB = db,
): Promise<ReviewLog[]> {
  const dayStart = learningDayStart(now, rolloverHour)
  return database.reviewLogs
    .where('[deckId+reviewedAt]')
    .between([deckId, dayStart], [deckId, Infinity], true, true)
    .toArray()
}

/** Applies a review rating and appends an immutable log entry atomically. */
export async function recordReview(
  input: {
    card: Card
    rating: Rating
    scheduler: Scheduler
    now: number
    durationMs: number
  },
  database: EbbflowDB = db,
): Promise<{ card: Card; log: ReviewLog; undo: UndoEntry }> {
  return database.transaction('rw', [database.cards, database.reviewLogs], async () => {
    const { card: scheduled, log: logDraft } = input.scheduler.review(
      input.card,
      input.rating,
      input.now,
    )
    const savedCard: Card = { ...scheduled, updatedAt: input.now }
    const log: ReviewLog = {
      ...logDraft,
      id: newId(),
      durationMs: Math.max(0, Math.round(input.durationMs)),
    }
    await database.cards.put(savedCard)
    await database.reviewLogs.add(log)
    return {
      card: savedCard,
      log,
      undo: { cardBefore: input.card, logId: log.id },
    }
  })
}

/** Reverts the last review by restoring the prior card snapshot and deleting its log. */
export async function undoReview(
  entry: UndoEntry,
  database: EbbflowDB = db,
): Promise<void> {
  await database.transaction('rw', [database.cards, database.reviewLogs], async () => {
    await database.cards.put(entry.cardBefore)
    await database.reviewLogs.delete(entry.logId)
  })
}
