import { clozeNumbers } from '@/lib/cloze'
import {
  ancestorNames,
  buildDeckTree,
  DECK_SEPARATOR,
  findNode,
  flattenTree,
  isWithin,
  normalizeDeckName,
  sameName,
  subtreeIds,
} from '@/lib/deck-tree'
import { isBlankHtml, sanitizeHtml, textToHtml } from '@/lib/html'
import { t } from '@/lib/i18n'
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

/** The settings a user can change on the deck options page. */
export type DeckOptions = Pick<
  DeckConfig,
  | 'newPerDay'
  | 'reviewsPerDay'
  | 'newCardOrder'
  | 'reviewCardOrder'
  | 'desiredRetention'
  | 'learningSteps'
  | 'relearningSteps'
  | 'maximumInterval'
  | 'allowModelOverride'
  | 'autoplayAudio'
>

function requireWhole(value: number, min: number, max: number, message: string): number {
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(message)
  return value
}

function validateOptions(options: DeckOptions): DeckOptions {
  const retention = Math.round(options.desiredRetention * 100) / 100
  if (!(retention >= 0.7 && retention <= 0.97)) {
    throw new Error(
      t(
        'เป้าหมายการจำต้องอยู่ระหว่าง 70% ถึง 97%',
        'Desired retention must be between 70% and 97%',
      ),
    )
  }
  return {
    newPerDay: requireWhole(
      options.newPerDay,
      0,
      9999,
      t('การ์ดใหม่ต่อวันต้องเป็น 0–9999', 'New cards per day must be between 0 and 9999'),
    ),
    reviewsPerDay: requireWhole(
      options.reviewsPerDay,
      0,
      99_999,
      t(
        'จำนวนทบทวนต่อวันต้องเป็น 0–99999',
        'Max reviews per day must be between 0 and 99999',
      ),
    ),
    desiredRetention: retention,
    learningSteps: [...options.learningSteps],
    relearningSteps: [...options.relearningSteps],
    maximumInterval: requireWhole(
      options.maximumInterval,
      1,
      36_500,
      t(
        'ระยะห่างสูงสุดต้องเป็น 1–36500 วัน',
        'Maximum interval must be between 1 and 36500 days',
      ),
    ),
    allowModelOverride: Boolean(options.allowModelOverride),
    autoplayAudio: options.autoplayAudio !== false,
    newCardOrder: options.newCardOrder === 'random' ? 'random' : 'sequential',
    reviewCardOrder: options.reviewCardOrder === 'random' ? 'random' : 'due',
  }
}

/**
 * Saves a deck's settings. A deck still on the shared default settings gets its own copy,
 * so changing one deck never changes another.
 */
export async function saveDeckOptions(
  deckId: ID,
  options: DeckOptions,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<DeckConfig> {
  return updateDeckConfig(deckId, validateOptions(options), now, database)
}

/**
 * Sets the FSRS weights a deck schedules with: weights trained on the user's answers, which
 * are FSRS-6 weights, or null to go back to the defaults of the default FSRS version.
 */
export async function saveDeckWeights(
  deckId: ID,
  weights: readonly number[] | null,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<DeckConfig> {
  if (weights && (weights.length !== 21 || !weights.every(Number.isFinite))) {
    throw new Error(
      t(
        'ค่าที่คำนวณได้ไม่ถูกต้อง ลองคำนวณใหม่',
        'Computed weights are invalid. Please try again.',
      ),
    )
  }
  return updateDeckConfig(
    deckId,
    weights
      ? { fsrsVersion: 'FSRS-6', weights: [...weights] }
      : { fsrsVersion: DEFAULT_DECK_CONFIG.fsrsVersion, weights: null },
    now,
    database,
  )
}

/**
 * Changes a deck's settings. A deck on settings it shares (the defaults, or a copy other
 * decks also use) gets its own copy first, so the change stays with this deck.
 */
async function updateDeckConfig(
  deckId: ID,
  patch: Partial<Omit<DeckConfig, 'id' | 'name' | 'updatedAt'>>,
  now: number,
  database: EbbflowDB,
): Promise<DeckConfig> {
  return database.transaction('rw', [database.decks, database.deckConfigs], async () => {
    const deck = await getDeck(deckId, database)
    if (!deck) throw new Error(t('ไม่พบสำรับ', 'Deck not found'))
    const current = await getDeckConfig(deck.configId, now, database)
    const shared =
      current.id === DEFAULT_CONFIG_ID ||
      (await database.decks
        .filter((d) => d.id !== deck.id && d.configId === current.id)
        .count()) > 0
    const config: DeckConfig = shared
      ? { ...current, ...patch, id: newId(), name: deck.name, updatedAt: now }
      : { ...current, ...patch, updatedAt: now }
    await database.deckConfigs.put(config)
    if (shared) await database.decks.put({ ...deck, configId: config.id, updatedAt: now })
    return config
  })
}

/**
 * Stores rescheduled cards (see `planReschedule`), all or none. Returns the time they were
 * stored, which `undoReschedule` needs.
 */
export async function applyReschedule(
  changes: readonly { after: Card }[],
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  await database.cards.bulkPut(changes.map(({ after }) => ({ ...after, updatedAt: now })))
  return now
}

/**
 * Puts rescheduled cards back as they were. A card changed since the reschedule (answered,
 * edited) keeps its newer state. Returns how many cards were put back.
 */
export async function undoReschedule(
  changes: readonly { before: Card }[],
  appliedAt: number,
  database: EbbflowDB = db,
): Promise<number> {
  return database.transaction('rw', database.cards, async () => {
    const current = await database.cards.bulkGet(changes.map(({ before }) => before.id))
    const restore = changes
      .filter((_, i) => current[i]?.updatedAt === appliedAt)
      .map(({ before }) => ({
        ...before,
        updatedAt: Math.max(Date.now(), appliedAt + 1),
      }))
    await database.cards.bulkPut(restore)
    return restore.length
  })
}

/** Puts a deck back on the default settings and drops its own copy. */
export async function resetDeckOptions(
  deckId: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<DeckConfig> {
  return database.transaction('rw', [database.decks, database.deckConfigs], async () => {
    const deck = await getDeck(deckId, database)
    if (!deck) throw new Error(t('ไม่พบสำรับ', 'Deck not found'))
    const defaults = await ensureDefaultConfig(now, database)
    if (deck.configId === DEFAULT_CONFIG_ID) return defaults
    await database.decks.put({ ...deck, configId: DEFAULT_CONFIG_ID, updatedAt: now })
    const stillUsed = await database.decks
      .filter((d) => d.id !== deck.id && d.configId === deck.configId)
      .count()
    if (stillUsed === 0) await database.deckConfigs.delete(deck.configId)
    return defaults
  })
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
  const name = normalizeDeckName(input.name)
  const description = input.description?.trim() || undefined

  return database.transaction('rw', [database.decks, database.deckConfigs], async () => {
    const config = await ensureDefaultConfig(now, database)
    const decks = await listDecks(database)
    if (decks.some((deck) => sameName(deck.name, name))) {
      throw new Error(t('มีสำรับชื่อนี้แล้ว', 'A deck with this name already exists'))
    }
    await addMissingParents(database, decks, name, config.id, now)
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
  })
}

/** Creates any parent decks a name needs that do not exist yet ("A::B" needs "A"). */
async function addMissingParents(
  database: EbbflowDB,
  decks: readonly Deck[],
  name: string,
  configId: ID,
  now: number,
): Promise<void> {
  for (const parent of ancestorNames(name)) {
    if (decks.some((deck) => sameName(deck.name, parent))) continue
    await database.decks.add({
      id: newId(),
      name: parent,
      configId,
      createdAt: now,
      updatedAt: now,
    })
  }
}

/** `name`, or `name (2)`, `name (3)` … if a deck already has it. */
function freeName(decks: readonly Deck[], name: string): string {
  const taken = (candidate: string) =>
    decks.some((deck) => sameName(deck.name, candidate))
  if (!taken(name)) return name
  let n = 2
  while (taken(`${name} (${n})`)) n++
  return `${name} (${n})`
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
  const requestedName = normalizeDeckName(input.name)
  const description = input.description?.trim() || undefined

  const validatedNotes = input.notes.map((item) => ({
    type: item.type,
    front: textToHtml(
      requireNonEmpty(item.front, t('กรุณากรอกข้อความด้านหน้า', 'Please enter front text')),
    ),
    back: textToHtml(
      requireNonEmpty(item.back, t('กรุณากรอกข้อความด้านหลัง', 'Please enter back text')),
    ),
    tags: normalizeTags(item.tags),
  }))

  return database.transaction(
    'rw',
    [database.deckConfigs, database.decks, database.notes, database.cards],
    async () => {
      const config = await ensureDefaultConfig(now, database)
      const decks = await listDecks(database)
      const name = freeName(decks, requestedName)
      await addMissingParents(database, decks, name, config.id, now)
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

/**
 * Renames a deck or changes its description. Renaming a parent renames the decks inside it
 * too, and a name with "::" moves the deck under that parent (created if missing).
 */
export async function updateDeck(
  id: ID,
  patch: { name?: string; description?: string },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<Deck> {
  return database.transaction('rw', [database.decks], async () => {
    const decks = await listDecks(database)
    const existing = decks.find((deck) => deck.id === id)
    if (!existing) throw new Error(t('ไม่พบสำรับที่ต้องการแก้ไข', 'Deck to edit was not found'))

    const name = patch.name !== undefined ? normalizeDeckName(patch.name) : existing.name
    const nextDescription =
      patch.description !== undefined
        ? patch.description.trim() || undefined
        : existing.description

    const updated: Deck = { ...existing, name, updatedAt: now }
    if (nextDescription) updated.description = nextDescription
    else delete updated.description

    if (name !== existing.name) {
      const node = findNode(buildDeckTree(decks), id)
      const inside = node ? flattenTree(node.children).map((item) => item.deck) : []
      if (name.startsWith(existing.name + DECK_SEPARATOR)) {
        throw new Error(
          t(
            'ย้ายสำรับไปไว้ในสำรับย่อยของตัวเองไม่ได้',
            'Cannot move a deck inside its own subdeck',
          ),
        )
      }
      const insideIds = new Set(inside.map((deck) => deck.id))
      if (
        decks.some(
          (deck) =>
            deck.id !== id && !insideIds.has(deck.id) && sameName(deck.name, name),
        )
      ) {
        throw new Error(t('มีสำรับชื่อนี้แล้ว', 'A deck with this name already exists'))
      }
      await addMissingParents(database, decks, name, existing.configId, now)
      const renamed = inside.map((deck) => ({
        ...deck,
        name: name + deck.name.slice(existing.name.length),
        updatedAt: now,
      }))
      if (renamed.length > 0) await database.decks.bulkPut(renamed)
    }

    await database.decks.put(updated)
    return updated
  })
}

/** Soft-deletes a deck, the decks inside it, and all their notes and cards, atomically. */
export async function deleteDeck(
  id: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<void> {
  await database.transaction(
    'rw',
    [database.decks, database.notes, database.cards],
    async () => {
      const decks = await listDecks(database)
      const ids = subtreeIds(decks, id)
      if (ids.length === 0) return
      const idSet = new Set(ids)
      await database.decks.bulkPut(
        markDeleted(
          decks.filter((deck) => idSet.has(deck.id)),
          now,
        ),
      )

      const deletedNotes = markDeleted(
        await database.notes.where('deckId').anyOf(ids).toArray(),
        now,
      )
      if (deletedNotes.length > 0) await database.notes.bulkPut(deletedNotes)

      const deletedCards = markDeleted(
        await database.cards.where('deckId').anyOf(ids).toArray(),
        now,
      )
      if (deletedCards.length > 0) await database.cards.bulkPut(deletedCards)
    },
  )
}

/** Undoes `deleteDeck`: restores the deck, its child decks, notes and cards deleted at `deletedAt`. */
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

      const restoredDecks = clearDeletedAt(
        (await database.decks.toArray()).filter((item) => isWithin(item.name, deck.name)),
        deletedAt,
        now,
      )
      await database.decks.bulkPut(restoredDecks)
      const ids = restoredDecks.map((item) => item.id)

      const restoredNotes = clearDeletedAt(
        await database.notes.where('deckId').anyOf(ids).toArray(),
        deletedAt,
        now,
      )
      if (restoredNotes.length > 0) await database.notes.bulkPut(restoredNotes)

      const restoredCards = clearDeletedAt(
        await database.cards.where('deckId').anyOf(ids).toArray(),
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

/** A note's content as the editor sends it: HTML fields, sanitised on save. */
export type NoteContent =
  | { type: 'basic' | 'basic-reversed'; front: string; back: string }
  | { type: 'cloze'; text: string; extra?: string }

/** Validated, sanitised fields plus the card ordinals the note should have. */
function buildNoteFields(content: NoteContent): {
  fields: Record<string, string>
  ordinals: number[]
} {
  if (content.type === 'cloze') {
    const text = requireField(content.text, t('กรุณากรอกข้อความ', 'Please enter text'))
    const ordinals = clozeNumbers(text)
    if (ordinals.length === 0) {
      throw new Error(
        t(
          'ยังไม่มีคำที่ซ่อนไว้ เลือกคำในข้อความแล้วกดปุ่ม "ซ่อนคำ"',
          'No hidden words yet. Select a word in the text and click "Cloze".',
        ),
      )
    }
    const extra = sanitizeHtml(content.extra ?? '').trim()
    return { fields: { Text: text, Extra: isBlankHtml(extra) ? '' : extra }, ordinals }
  }
  return {
    fields: {
      Front: requireField(
        content.front,
        t('กรุณากรอกข้อความด้านหน้า', 'Please enter front text'),
      ),
      Back: requireField(
        content.back,
        t('กรุณากรอกข้อความด้านหลัง', 'Please enter back text'),
      ),
    },
    ordinals: content.type === 'basic-reversed' ? [0, 1] : [0],
  }
}

/**
 * Makes the note's active cards match `ordinals`: creates missing ones, restores deleted
 * ones (keeping their review history) and soft-deletes the rest. Run inside a transaction.
 */
async function syncNoteCards(
  database: EbbflowDB,
  note: Note,
  ordinals: readonly number[],
  now: number,
): Promise<Card[]> {
  const existingCards = await database.cards.where('noteId').equals(note.id).toArray()
  const active: Card[] = []
  for (const ordinal of ordinals) {
    active.push(
      await ensureActiveCard(database, existingCards, note.id, note.deckId, ordinal, now),
    )
  }
  const keep = new Set(ordinals)
  const removed = markDeleted(
    existingCards.filter((card) => !keep.has(card.ordinal)),
    now,
  )
  if (removed.length > 0) await database.cards.bulkPut(removed)
  return active.toSorted((a, b) => a.ordinal - b.ordinal)
}

export async function createNote(
  input: NoteContent & { deckId: ID; tags?: string[] },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<{ note: Note; cards: Card[] }> {
  const { fields, ordinals } = buildNoteFields(input)

  const note: Note = {
    id: newId(),
    deckId: input.deckId,
    type: input.type,
    fields,
    tags: normalizeTags(input.tags),
    createdAt: now,
    updatedAt: now,
  }

  const cards = ordinals.map((ordinal) =>
    buildNewCard(note.id, input.deckId, ordinal, now),
  )

  await database.transaction('rw', [database.notes, database.cards], async () => {
    await database.notes.add(note)
    await database.cards.bulkAdd(cards)
  })

  return { note, cards }
}

/**
 * Edits a note. Basic notes take `front`, `back` and may switch between Basic and
 * Basic + Reversed; cloze notes take `text` and `extra`. A note cannot change between the
 * two families, because their fields differ.
 */
export async function updateNote(
  id: ID,
  patch: {
    front?: string
    back?: string
    type?: 'basic' | 'basic-reversed'
    text?: string
    extra?: string
    tags?: string[]
  },
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<{ note: Note; cards: Card[] }> {
  return database.transaction('rw', [database.notes, database.cards], async () => {
    const existing = await database.notes.get(id)
    if (!existing || existing.deletedAt !== undefined) {
      throw new Error(t('ไม่พบโน้ตที่ต้องการแก้ไข', 'Note to edit was not found'))
    }

    let content: NoteContent
    if (existing.type === 'cloze') {
      if (patch.type !== undefined)
        throw new Error(
          t('เปลี่ยนประเภทของโน้ตเติมคำไม่ได้', 'Cannot change the type of a cloze note'),
        )
      content = {
        type: 'cloze',
        text: patch.text ?? existing.fields.Text ?? '',
        extra: patch.extra ?? existing.fields.Extra ?? '',
      }
    } else {
      content = {
        type: patch.type ?? existing.type,
        front: patch.front ?? existing.fields.Front ?? '',
        back: patch.back ?? existing.fields.Back ?? '',
      }
    }
    const { fields, ordinals } = buildNoteFields(content)

    const updatedNote: Note = {
      ...existing,
      type: content.type,
      fields: { ...existing.fields, ...fields },
      tags: patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags,
      updatedAt: now,
    }
    await database.notes.put(updatedNote)

    const cards = await syncNoteCards(database, updatedNote, ordinals, now)
    return { note: updatedNote, cards }
  })
}

export async function deleteNote(
  id: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<void> {
  await deleteNotes([id], now, database)
}

/**
 * Soft-deletes notes and all their cards, stamping them with `now` so `restoreNotes` can
 * bring back exactly this batch. Returns how many notes were deleted.
 */
export async function deleteNotes(
  ids: readonly ID[],
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  return database.transaction('rw', [database.notes, database.cards], async () => {
    const notes = markDeleted(await activeNotes(database, ids), now)
    if (notes.length > 0) await database.notes.bulkPut(notes)

    const cards = markDeleted(
      await database.cards
        .where('noteId')
        .anyOf([...ids])
        .toArray(),
      now,
    )
    if (cards.length > 0) await database.cards.bulkPut(cards)
    return notes.length
  })
}

/** Undoes `deleteNotes`: restores the notes and cards deleted at `deletedAt`. */
export async function restoreNotes(
  ids: readonly ID[],
  deletedAt: number,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  return database.transaction('rw', [database.notes, database.cards], async () => {
    const found = await database.notes.bulkGet([...ids])
    const notes = clearDeletedAt(
      found.filter((note): note is Note => note !== undefined),
      deletedAt,
      now,
    )
    if (notes.length > 0) await database.notes.bulkPut(notes)

    const cards = clearDeletedAt(
      await database.cards
        .where('noteId')
        .anyOf([...ids])
        .toArray(),
      deletedAt,
      now,
    )
    if (cards.length > 0) await database.cards.bulkPut(cards)
    return notes.length
  })
}

async function activeNotes(database: EbbflowDB, ids: readonly ID[]): Promise<Note[]> {
  const found = await database.notes.bulkGet([...ids])
  return found.filter(
    (note): note is Note => note !== undefined && note.deletedAt === undefined,
  )
}

/** Suspends or unsuspends cards. Suspended cards stay out of reviews. Returns the count changed. */
export async function setCardsSuspended(
  ids: readonly ID[],
  suspended: boolean,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  return database.transaction('rw', database.cards, async () => {
    const found = await database.cards.bulkGet([...ids])
    const changed = found
      .filter(
        (card): card is Card =>
          card !== undefined &&
          card.deletedAt === undefined &&
          card.suspended !== suspended,
      )
      .map((card) => ({ ...card, suspended, updatedAt: now }))
    if (changed.length > 0) await database.cards.bulkPut(changed)
    return changed.length
  })
}

/** Moves notes, with all their cards, to another deck. Returns how many notes moved. */
export async function moveNotes(
  ids: readonly ID[],
  deckId: ID,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  return database.transaction(
    'rw',
    [database.decks, database.notes, database.cards],
    async () => {
      const deck = await database.decks.get(deckId)
      if (!deck || deck.deletedAt !== undefined)
        throw new Error(t('ไม่พบสำรับปลายทาง', 'Target deck not found'))

      const notes = (await activeNotes(database, ids)).filter(
        (note) => note.deckId !== deckId,
      )
      if (notes.length === 0) return 0
      await database.notes.bulkPut(
        notes.map((note) => ({ ...note, deckId, updatedAt: now })),
      )
      const cards = await database.cards
        .where('noteId')
        .anyOf(notes.map((note) => note.id))
        .toArray()
      await database.cards.bulkPut(
        cards.map((card) => ({ ...card, deckId, updatedAt: now })),
      )
      return notes.length
    },
  )
}

/** Splits what the user typed into tags: separated by spaces or commas. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>()
  return input
    .split(/[\s,]+/)
    .filter(Boolean)
    .filter((tag) => {
      const key = tag.toLocaleLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

/** Adds tags to notes, skipping ones a note already has (ignoring case). Returns notes changed. */
export function addTagsToNotes(
  ids: readonly ID[],
  tags: readonly string[],
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  const add = normalizeTags(tags)
  return updateTags(ids, now, database, (current) => {
    const have = new Set(current.map((tag) => tag.toLocaleLowerCase()))
    const extra = add.filter((tag) => !have.has(tag.toLocaleLowerCase()))
    return extra.length > 0 ? [...current, ...extra] : null
  })
}

/** Removes tags from notes (ignoring case). Returns notes changed. */
export function removeTagsFromNotes(
  ids: readonly ID[],
  tags: readonly string[],
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<number> {
  const drop = new Set(normalizeTags(tags).map((tag) => tag.toLocaleLowerCase()))
  return updateTags(ids, now, database, (current) => {
    const kept = current.filter((tag) => !drop.has(tag.toLocaleLowerCase()))
    return kept.length < current.length ? kept : null
  })
}

/** Applies `change` to each note's tags; `null` means "unchanged". */
async function updateTags(
  ids: readonly ID[],
  now: number,
  database: EbbflowDB,
  change: (tags: string[]) => string[] | null,
): Promise<number> {
  return database.transaction('rw', database.notes, async () => {
    const changed: Note[] = []
    for (const note of await activeNotes(database, ids)) {
      const tags = change(note.tags)
      if (tags) changed.push({ ...note, tags, updatedAt: now })
    }
    if (changed.length > 0) await database.notes.bulkPut(changed)
    return changed.length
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
    const current = await database.cards.get(input.card.id)
    if (
      !current ||
      current.deletedAt !== undefined ||
      current.suspended ||
      current.deckId !== input.card.deckId ||
      current.lastReview !== input.card.lastReview
    ) {
      throw new Error(
        t(
          'การ์ดเปลี่ยนไปแล้ว กรุณาเปิดสำรับใหม่',
          'This card has changed. Please reopen the deck.',
        ),
      )
    }
    const { card: scheduled, log: logDraft } = input.scheduler.review(
      current,
      input.rating,
      input.now,
    )
    const savedCard: Card = {
      ...scheduled,
      updatedAt: Math.max(current.updatedAt + 1, input.now),
    }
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
      undo: { cardBefore: current, logId: log.id },
    }
  })
}

/** Reverts the last review by restoring the prior card snapshot and deleting its log. */
export async function undoReview(
  entry: UndoEntry,
  database: EbbflowDB = db,
): Promise<void> {
  await database.transaction(
    'rw',
    [database.cards, database.reviewLogs, database.undo],
    async () => {
      const log = await database.reviewLogs.get(entry.logId)
      const current = await database.cards.get(entry.cardBefore.id)
      if (
        !log ||
        !current ||
        current.deletedAt !== undefined ||
        current.deckId !== entry.cardBefore.deckId ||
        current.suspended ||
        current.lastReview !== log.reviewedAt
      )
        throw new Error(
          t(
            'การ์ดเปลี่ยนไปแล้ว กรุณาเปิดสำรับใหม่',
            'This card has changed. Please reopen the deck.',
          ),
        )
      const updatedAt = Math.max(Date.now(), current.updatedAt + 1)
      await database.cards.put({ ...entry.cardBefore, updatedAt })
      await database.undo.put({ id: entry.logId, updatedAt })
      await database.reviewLogs.delete(entry.logId)
    },
  )
}
