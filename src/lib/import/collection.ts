import { db, DEFAULT_CONFIG_ID, type EbbflowDB, type MediaAsset } from '@/db/db'
import { ensureDefaultConfig } from '@/db/repositories'
import type { Card, Deck, DeckConfig, ID, Note, ReviewLog } from '@/db/types'
import {
  ancestorNames,
  DECK_SEPARATOR,
  normalizeDeckName,
  sameName,
} from '@/lib/deck-tree'
import { sanitizeHtml } from '@/lib/html'
import { newId } from '@/lib/id'

/**
 * Records to bring into the collection, from a backup file, a CSV file or an Anki package.
 * Every import goes through `writeBundle`, so they all follow the same rules.
 */
export interface ImportBundle {
  decks: Deck[]
  deckConfigs: DeckConfig[]
  notes: Note[]
  cards: Card[]
  reviewLogs: ReviewLog[]
  media: { name: string; blob: Blob; mime: string }[]
}

export interface ImportCounts {
  added: number
  updated: number
  unchanged: number
}

export interface ImportResult {
  decks: ImportCounts
  notes: ImportCounts
  cards: ImportCounts
  reviewLogs: number
  /** Images and sounds stored. */
  media: number
  /** How many of `media` are sounds. */
  sounds: number
  /** Where each incoming deck ended up (its own id, or a deck that already had its name). */
  deckIds: Map<ID, ID>
}

const counts = (): ImportCounts => ({ added: 0, updated: 0, unchanged: 0 })

type Stamped = { id: ID; updatedAt: number; deletedAt?: number }

/**
 * Last write wins: the incoming record replaces a stored one only when it is newer. The
 * same file imported twice therefore changes nothing the second time, and cards reviewed
 * since a backup keep their newer progress.
 */
function decide<T extends Stamped>(
  existing: T | undefined,
  incoming: T,
  tally: ImportCounts,
): T | null {
  if (!existing) {
    tally.added++
    return incoming
  }
  if (incoming.updatedAt > existing.updatedAt) {
    tally.updated++
    return incoming
  }
  tally.unchanged++
  return null
}

function cleanFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, sanitizeHtml(value ?? '').trim()]),
  )
}

/** Parents first, so a child deck can always find the parent it belongs under. */
function byDepth(a: Deck, b: Deck): number {
  return a.name.split(DECK_SEPARATOR).length - b.name.split(DECK_SEPARATOR).length
}

/**
 * Adds the bundle to the collection in one transaction: all of it, or none of it.
 *
 * - A deck is matched by id, then by name: an incoming deck named like an existing one
 *   joins that deck rather than making a second deck with the same name.
 * - Decks, settings, notes and cards with a known id follow last-write-wins (`decide`).
 * - Review logs are history: they are only ever added, never changed.
 * - Images are named by their content or by the package, so a known name is skipped.
 * - Note HTML is sanitised here, whatever produced it.
 */
export async function writeBundle(
  bundle: ImportBundle,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<ImportResult> {
  const result: ImportResult = {
    decks: counts(),
    notes: counts(),
    cards: counts(),
    reviewLogs: 0,
    media: 0,
    sounds: 0,
    deckIds: new Map(),
  }

  await database.transaction(
    'rw',
    [
      database.decks,
      database.deckConfigs,
      database.notes,
      database.cards,
      database.reviewLogs,
      database.media,
    ],
    async () => {
      const defaultConfig = await ensureDefaultConfig(now, database)

      // Settings first: decks point at them.
      const configIds = new Set((await database.deckConfigs.toArray()).map((c) => c.id))
      for (const config of bundle.deckConfigs) {
        const existing = await database.deckConfigs.get(config.id)
        const keep = decide(existing, config, counts())
        if (keep) await database.deckConfigs.put(keep)
        configIds.add(config.id)
      }

      const stored = await database.decks.toArray()
      const byId = new Map(stored.map((deck) => [deck.id, deck]))
      const active = () =>
        [...byId.values()].filter((deck) => deck.deletedAt === undefined)

      for (const incoming of bundle.decks.toSorted(byDepth)) {
        const deck: Deck = {
          ...incoming,
          name: normalizeDeckName(incoming.name),
          configId: configIds.has(incoming.configId)
            ? incoming.configId
            : defaultConfig.id,
        }
        const sameId = byId.get(deck.id)
        if (sameId) {
          const nameTaken = active().some(
            (other) => other.id !== deck.id && sameName(other.name, deck.name),
          )
          const keep = decide(
            sameId,
            nameTaken ? { ...deck, name: sameId.name } : deck,
            result.decks,
          )
          if (keep) {
            await database.decks.put(keep)
            byId.set(keep.id, keep)
          }
          result.deckIds.set(incoming.id, deck.id)
          continue
        }
        // Decks in the bin keep their own identity; only live decks join by name.
        const sameNamed =
          deck.deletedAt === undefined
            ? active().find((other) => sameName(other.name, deck.name))
            : undefined
        if (sameNamed) {
          result.decks.unchanged++
          result.deckIds.set(incoming.id, sameNamed.id)
          continue
        }
        await database.decks.add(deck)
        byId.set(deck.id, deck)
        result.decks.added++
        result.deckIds.set(incoming.id, deck.id)
      }

      // A child deck whose parent was not in the bundle still needs that parent.
      for (const deck of active()) {
        for (const parent of ancestorNames(deck.name)) {
          if (active().some((other) => sameName(other.name, parent))) continue
          const created: Deck = {
            id: newId(),
            name: parent,
            configId: defaultConfig.id,
            createdAt: now,
            updatedAt: now,
          }
          await database.decks.add(created)
          byId.set(created.id, created)
          result.decks.added++
        }
      }

      const deckFor = (deckId: ID) => result.deckIds.get(deckId) ?? deckId
      const knownDeck = (deckId: ID) => byId.has(deckId)

      const noteDecks = new Map<ID, ID>()
      for (const incoming of bundle.notes) {
        const note: Note = {
          ...incoming,
          deckId: deckFor(incoming.deckId),
          fields: cleanFields(incoming.fields),
        }
        if (!knownDeck(note.deckId)) continue
        const existing = await database.notes.get(note.id)
        const keep = decide(existing, note, result.notes)
        if (keep) await database.notes.put(keep)
        noteDecks.set(note.id, (keep ?? existing ?? note).deckId)
      }

      for (const incoming of bundle.cards) {
        // A card always sits in its note's deck (the stored note's, if that one was kept).
        const noteDeck =
          noteDecks.get(incoming.noteId) ??
          (await database.notes.get(incoming.noteId))?.deckId
        if (noteDeck === undefined) continue
        const existing = await database.cards.get(incoming.id)
        const keep = decide(existing, { ...incoming, deckId: noteDeck }, result.cards)
        if (keep) await database.cards.put(keep)
      }

      const logIds = bundle.reviewLogs.map((log) => log.id)
      const known = new Set(
        (await database.reviewLogs.bulkGet(logIds)).flatMap((log) =>
          log ? [log.id] : [],
        ),
      )
      const newLogs = bundle.reviewLogs
        .filter((log) => !known.has(log.id))
        .map((log) => ({ ...log, deckId: deckFor(log.deckId) }))
      if (newLogs.length > 0) await database.reviewLogs.bulkAdd(newLogs)
      result.reviewLogs = newLogs.length

      const names = bundle.media.map((item) => item.name)
      const have = new Set(
        (await database.media.bulkGet(names)).flatMap((asset) =>
          asset ? [asset.id] : [],
        ),
      )
      const newMedia: MediaAsset[] = bundle.media
        .filter((item) => !have.has(item.name))
        .map((item) => ({
          id: item.name,
          name: item.name,
          blob: item.blob,
          mime: item.mime,
        }))
      if (newMedia.length > 0) await database.media.bulkPut(newMedia)
      result.media = newMedia.length
      result.sounds = newMedia.filter((item) => item.mime.startsWith('audio/')).length
    },
  )

  return result
}

/** Everything stored, including records in the bin: what `replaceCollection` puts back. */
export async function snapshotCollection(
  database: EbbflowDB = db,
): Promise<ImportBundle> {
  const [decks, deckConfigs, notes, cards, reviewLogs, media] = await Promise.all([
    database.decks.toArray(),
    database.deckConfigs.toArray(),
    database.notes.toArray(),
    database.cards.toArray(),
    database.reviewLogs.toArray(),
    database.media.toArray(),
  ])
  return { decks, deckConfigs, notes, cards, reviewLogs, media }
}

/**
 * Empties the collection and writes the bundle in its place, in one transaction. Used to
 * restore a backup over everything, and to undo that.
 */
export async function replaceCollection(
  bundle: ImportBundle,
  now = Date.now(),
  database: EbbflowDB = db,
): Promise<ImportResult> {
  return database.transaction(
    'rw',
    [
      database.decks,
      database.deckConfigs,
      database.notes,
      database.cards,
      database.reviewLogs,
      database.media,
      database.syncState,
      database.syncMeta,
      database.undo,
    ],
    async () => {
      // A replacement is local. Ask before merging it with this account again.
      await database.syncState.update('local', { enabled: false, cursor: '0' })
      await Promise.all([
        database.syncMeta.clear(),
        database.undo.clear(),
        database.decks.clear(),
        database.deckConfigs.clear(),
        database.notes.clear(),
        database.cards.clear(),
        database.reviewLogs.clear(),
        database.media.clear(),
      ])
      // Keep the default settings' id stable even if the bundle has none.
      if (!bundle.deckConfigs.some((config) => config.id === DEFAULT_CONFIG_ID)) {
        await ensureDefaultConfig(now, database)
      }
      return writeBundle(bundle, now, database)
    },
  )
}
