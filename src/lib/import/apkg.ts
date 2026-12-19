import { decompress } from 'fzstd'
import { unzipSync } from 'fflate'
import type { Database, SqlJsStatic, SqlValue } from 'sql.js'
import { t } from '@/lib/i18n'
import {
  type Card,
  type CardMemory,
  CardState,
  type Deck,
  DEFAULT_CONFIG_ID,
  type DeckConfig,
  type FsrsVersion,
  type ID,
  type Note,
  type Rating,
  type ReviewLog,
} from '@/db/types'
import { clozeNumbers } from '@/lib/cloze'
import { normalizeDeckName } from '@/lib/deck-tree'
import { AUDIO_MIME, MAX_SOUND_BYTES } from '@/lib/media-name'
import { newId } from '@/lib/id'
import { DEFAULT_DECK_CONFIG, newCardMemory } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'
import type { Scheduler } from '@/scheduler/types'
import type { ImportBundle } from './collection'
import { protoBytes, protoNumber, protoString, readMessage } from './protobuf'

/**
 * Reads an Anki package (.apkg, or a whole-collection .colpkg) into an import bundle. Pure
 * apart from the clock: it runs in a Web Worker in the app and in Node in the tests.
 *
 * Supported: the older package (`collection.anki2`/`.anki21`, SQLite with JSON models) and
 * the newer one (`meta` + zstd-compressed `collection.anki21b`, protobuf media list).
 * Basic, Basic + reversed and Cloze map to the same note types here; any other note type
 * becomes Basic, its first field the front and the other fields the back. Images and
 * sounds the notes use come along; other files are left out.
 */

export interface AnkiSummary {
  deckNames: string[]
  notes: number
  cards: number
  reviews: number
  images: number
  sounds: number
  /** Notes that could not become cards (an empty front, a cloze with nothing hidden). */
  skippedNotes: number
  /** Notes with a sound that could not come along (missing, too large or an unknown type). */
  missingSounds: number
  /** Cards with review progress (not new). */
  scheduledCards: number
  /** Cards whose memory had to be estimated from their interval, without full history. */
  estimatedCards: number
  fsrsVersion: FsrsVersion
}

export interface AnkiImport {
  bundle: ImportBundle
  summary: AnkiSummary
}

export class AnkiImportError extends Error {}

/** The settings preset Anki decks get when their history cannot be replayed. */
export const ANKI_CONFIG_ID = 'anki-import'

const DAY_SECONDS = 86_400

const IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
}

export { MAX_SOUND_BYTES }

interface Model {
  cloze: boolean
  /**
   * The second template asks for the first template's answer and vice versa.
   */
  reversed: boolean
  /**
   * For other note types: which fields (by position) the first card shows on its front,
   * and which its answer adds, read from the card template. Null when the template names
   * no field, which leaves the first field as the front and the rest as the back.
   */
  layout: { front: number[]; back: number[] } | null
  /** Image occlusion: masks drawn over a picture, which Ebbflow cannot show. */
  unsupported: boolean
}

interface Template {
  question: string
  answer: string
}

const PLAIN_MODEL: Model = {
  cloze: false,
  reversed: false,
  layout: null,
  unsupported: false,
}

interface AnkiNote {
  id: number
  guid: string
  mid: number
  mod: number
  tags: string
  flds: string
}

interface AnkiCard {
  id: number
  nid: number
  did: number
  ord: number
  mod: number
  type: number
  queue: number
  due: number
  ivl: number
  factor: number
  reps: number
  lapses: number
  odue: number
  odid: number
  flags: number
  data: string
}

interface AnkiReview {
  id: number
  cid: number
  ease: number
  time: number
  type: number
}

function rows<T>(database: Database, sql: string): T[] {
  const result = database.exec(sql)[0]
  if (!result) return []
  return result.values.map(
    (values: SqlValue[]) =>
      Object.fromEntries(result.columns.map((column, i) => [column, values[i]])) as T,
  )
}

/**
 * Current Anki declares names with its own "unicase" collation, which sql.js cannot add,
 * and SQLite refuses to read those tables without it. Reading needs no ordering by name,
 * so the copy in memory is told to use SQLite's built-in NOCASE instead.
 */
function replaceAnkiCollation(database: Database): void {
  const [found] = rows<{ n: number }>(
    database,
    "select count(*) as n from sqlite_master where sql like '%collate unicase%'",
  )
  if (!found?.n) return
  const [version] = rows<{ schema_version: number }>(database, 'pragma schema_version')
  database.exec(`
    pragma writable_schema = on;
    update sqlite_master set sql = replace(replace(sql, 'COLLATE unicase', 'COLLATE NOCASE'),
      'collate unicase', 'collate nocase') where sql like '%collate unicase%';
    pragma writable_schema = off;
    pragma schema_version = ${(version?.schema_version ?? 0) + 1};
  `)
}

function hasTable(database: Database, name: string): boolean {
  return (
    rows(database, `select name from sqlite_master where type='table' and name='${name}'`)
      .length > 0
  )
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ---- reading the package --------------------------------------------------------------

/** The package's own files; everything else in the zip is media, numbered 0, 1, 2… */
const PACKAGE_FILES = new Set([
  'meta',
  'media',
  'collection.anki2',
  'collection.anki21',
  'collection.anki21b',
])

async function openPackage(data: Uint8Array) {
  let zip: Record<string, Uint8Array>
  try {
    // Media can be hundreds of MB of sound: unpack only what is needed, when it is needed.
    zip = unzipSync(data, { filter: (file) => PACKAGE_FILES.has(file.name) })
  } catch {
    throw new AnkiImportError(
      t(
        'ไฟล์นี้ไม่ใช่สำรับของ Anki (.apkg) หรือไฟล์เสียหาย',
        'This file is not a valid Anki package (.apkg) or is corrupted.',
      ),
    )
  }
  const metaFile = zip.meta
  // meta.version: 1 and 2 are the older layouts, 3 compresses everything with zstd.
  const version = metaFile ? protoNumber(readMessage(metaFile), 1) : 1
  const compressed = version >= 3

  const inflate = (bytes: Uint8Array) => (compressed ? decompress(bytes) : bytes)
  const read = async (name: string) => {
    const bytes = zip[name]
    return bytes ? inflate(bytes) : null
  }
  /** Unpacks these media entries in one pass; a damaged one is left out. */
  const readMedia = (entries: ReadonlySet<string>) => {
    const found = new Map<string, Uint8Array>()
    if (entries.size === 0) return found
    let files: Record<string, Uint8Array>
    try {
      files = unzipSync(data, { filter: (file) => entries.has(file.name) })
    } catch {
      return found
    }
    for (const [entry, bytes] of Object.entries(files)) {
      try {
        found.set(entry, inflate(bytes))
      } catch {
        // A damaged image loses that image, not the cards.
      }
    }
    return found
  }

  const collection =
    (compressed ? await read('collection.anki21b') : null) ??
    (await read('collection.anki21')) ??
    (await read('collection.anki2'))
  if (!collection) {
    throw new AnkiImportError(
      zip['collection.anki21b']
        ? t(
            'สำรับนี้มาจาก Anki รุ่นที่ใหม่เกินกว่าจะอ่านได้ ลองส่งออกใหม่โดยเลือก "รองรับ Anki รุ่นเก่า"',
            'This deck is from a newer Anki format that cannot be read yet. Try exporting again with "Support older Anki versions".',
          )
        : t(
            'ไฟล์นี้ไม่ใช่สำรับของ Anki (.apkg) หรือไฟล์เสียหาย',
            'This file is not a valid Anki package (.apkg) or is corrupted.',
          ),
    )
  }

  // The media list: JSON {"0": "name.png"} in older packages, protobuf in newer ones,
  // where an entry's zip name is its position unless it says otherwise.
  const media = new Map<string, string>() // zip entry → file name
  const mediaFile = await read('media')
  if (mediaFile && mediaFile.length > 0) {
    if (compressed) {
      protoBytes(readMessage(mediaFile), 1).forEach((entry, index) => {
        const message = readMessage(entry)
        const legacy = message.get(255)
        media.set(
          legacy ? String(protoNumber(message, 255)) : String(index),
          protoString(message, 1),
        )
      })
    } else {
      try {
        for (const [entry, name] of Object.entries(
          JSON.parse(new TextDecoder().decode(mediaFile)) as Record<string, string>,
        )) {
          media.set(entry, name)
        }
      } catch {
        // A broken media list loses the images, not the cards.
      }
    }
  }
  return { collection, media, readMedia }
}

const byOrd = <T extends { ord: number }>(items: T[]) =>
  items.toSorted((a, b) => a.ord - b.ord)

/**
 * The fields a template puts on the card, in order of first appearance: {{Field}} and
 * filtered ones such as {{hint:Field}}. Fields the learner types in ({{type:Field}}) are
 * the answer, so they come back separately. Section markers ({{#Field}}) are skipped.
 */
function templateFields(template: string, fields: string[]) {
  const shown: number[] = []
  const typed: number[] = []
  for (const match of template.matchAll(/\{\{(?![#^/!])([^{}]+)\}\}/g)) {
    const parts = match[1]!.split(':').map((part) => part.trim())
    const index = fields.indexOf(parts.at(-1)!)
    if (index < 0) continue
    const list = parts.slice(0, -1).includes('type') ? typed : shown
    if (!list.includes(index)) list.push(index)
  }
  return { shown, typed }
}

function layoutOf(fields: string[], template: Template | undefined): Model['layout'] {
  if (!template) return null
  const question = templateFields(template.question, fields)
  const answer = templateFields(template.answer, fields)
  const front = question.shown.filter((index) => !question.typed.includes(index))
  if (front.length === 0) return null
  const back = [...question.typed, ...answer.typed, ...answer.shown].filter(
    (index, position, all) => !front.includes(index) && all.indexOf(index) === position,
  )
  // An answer that adds nothing named (or a template without one): the other fields.
  return {
    front,
    back:
      back.length > 0 ? back : fields.map((_, i) => i).filter((i) => !front.includes(i)),
  }
}

function shapeOf(cloze: boolean, fields: string[], templates: Template[]): Model {
  const layout = cloze ? null : layoutOf(fields, templates[0])
  const reverse = templates.length === 2 ? layoutOf(fields, templates[1]) : null
  const reversed = Boolean(
    layout &&
    reverse &&
    reverse.front.some((i) => layout.back.includes(i)) &&
    reverse.back.some((i) => layout.front.includes(i)),
  )
  return {
    cloze,
    reversed,
    layout,
    unsupported: templates.some((template) =>
      template.question.includes('image-occlusion'),
    ),
  }
}

function readModels(database: Database): Map<number, Model> {
  const models = new Map<number, Model>()
  if (hasTable(database, 'notetypes')) {
    // Newer collections: note types, fields and templates in their own tables, with
    // settings in protobuf (note type field 1 = kind, template field 1 = question format).
    const fields = new Map<number, string[]>()
    for (const row of rows<{ ntid: number; name: string }>(
      database,
      'select ntid, name from fields order by ntid, ord',
    )) {
      fields.set(row.ntid, [...(fields.get(row.ntid) ?? []), row.name])
    }
    // Template settings: field 1 = question format, field 2 = answer format.
    const templates = new Map<number, Template[]>()
    for (const row of rows<{ ntid: number; config: Uint8Array }>(
      database,
      'select ntid, config from templates order by ntid, ord',
    )) {
      const config = readMessage(row.config)
      const template = {
        question: protoString(config, 1),
        answer: protoString(config, 2),
      }
      templates.set(row.ntid, [...(templates.get(row.ntid) ?? []), template])
    }
    for (const row of rows<{ id: number; config: Uint8Array }>(
      database,
      'select id, config from notetypes',
    )) {
      models.set(
        row.id,
        shapeOf(
          protoNumber(readMessage(row.config), 1) === 1,
          fields.get(row.id) ?? [],
          templates.get(row.id) ?? [],
        ),
      )
    }
    return models
  }
  const [col] = rows<{ models: string }>(database, 'select models from col')
  const json = JSON.parse(col?.models || '{}') as Record<
    string,
    {
      id: number
      type: number
      flds: { name: string; ord: number }[]
      tmpls: { qfmt: string; afmt?: string; ord: number }[]
    }
  >
  for (const model of Object.values(json)) {
    models.set(
      Number(model.id),
      shapeOf(
        model.type === 1,
        byOrd(model.flds ?? []).map((field) => field.name),
        byOrd(model.tmpls ?? []).map((template) => ({
          question: template.qfmt ?? '',
          answer: template.afmt ?? '',
        })),
      ),
    )
  }
  return models
}

function readDecks(database: Database): Map<number, string> {
  const decks = new Map<number, string>()
  if (hasTable(database, 'decks')) {
    // Newer collections separate deck levels with \x1f instead of "::".
    for (const row of rows<{ id: number; name: string }>(
      database,
      'select id, name from decks',
    )) {
      decks.set(row.id, row.name.replaceAll('\x1f', '::'))
    }
    return decks
  }
  const [col] = rows<{ decks: string }>(database, 'select decks from col')
  for (const deck of Object.values(
    JSON.parse(col?.decks || '{}') as Record<string, { id: number; name: string }>,
  )) {
    decks.set(Number(deck.id), deck.name)
  }
  return decks
}

// ---- note content --------------------------------------------------------------------

const extensionOf = (name: string) =>
  /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ''

const SOUND = /\[sound:([^\]]*)\]/g
const IMG_SRC = /(<img\b[^>]*?\ssrc\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi

/** %-decoding that leaves text it cannot decode as it is ("100%.png"). */
function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/** The image names a field points at, as written and %-decoded. */
function imageSources(html: string): string[] {
  return [...html.matchAll(IMG_SRC)].flatMap((match) => {
    const original = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '')
    return [original, safeDecode(original)]
  })
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

/** The sound names a field plays, as written and with HTML entities decoded. */
function soundSources(html: string): string[] {
  return [...html.matchAll(SOUND)].flatMap((match) => [
    match[1]!,
    decodeEntities(match[1]!),
  ])
}

const storedName = (name: string, names: ReadonlyMap<string, string>) =>
  names.get(name) ?? names.get(decodeEntities(name))

/** Points images and sounds at their stored names; a sound that did not come along goes. */
function rewriteField(html: string, names: ReadonlyMap<string, string>): string {
  return html
    .replace(SOUND, (_match, name: string) => {
      const stored = storedName(name, names)
      return stored ? `[sound:${stored}]` : ''
    })
    .replace(IMG_SRC, (match, start: string, dq?: string, sq?: string, bare?: string) => {
      const original = decodeEntities(dq ?? sq ?? bare ?? '')
      const stored = names.get(original) ?? names.get(safeDecode(original))
      return stored ? `${start}"${stored}"` : match
    })
}

function isBlank(html: string): boolean {
  return (
    html
      .replace(/<img\b/gi, 'x<')
      .replace(SOUND, 'x')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim() === ''
  )
}

// ---- scheduling ----------------------------------------------------------------------

/** Anki's ease buttons and Ebbflow's ratings use the same numbers, 1–4. */
const isRating = (ease: number): ease is Rating => ease >= 1 && ease <= 4

/** A due value in epoch ms: Anki stores seconds for intraday learning, else a day number. */
function dueMs(due: number, collectionStart: number): number {
  return due > 1_000_000_000 ? due * 1000 : (collectionStart + due * DAY_SECONDS) * 1000
}

function statusOf(state: CardState): CardMemory['scheduleStatus'] {
  return state === CardState.New
    ? 'new'
    : state === CardState.Review
      ? 'review'
      : 'learning'
}

/**
 * Memory when no review history explains it: an interval scheduled at 90% recall is about
 * one stability (FSRS's curve passes 90% at t = S), and a higher ease means an easier card.
 */
function estimateMemory(card: AnkiCard): Pick<CardMemory, 'stability' | 'difficulty'> {
  const ease = card.factor > 0 ? card.factor : 2500
  return {
    stability: Math.max(card.ivl, 0.5),
    difficulty: Math.min(10, Math.max(1, 10 - ((ease - 1300) * 5) / 1200)),
  }
}

function fsrsFromData(data: string): { s: number; d: number } | null {
  try {
    const parsed = JSON.parse(data || '{}') as { s?: unknown; d?: unknown }
    return typeof parsed.s === 'number' && typeof parsed.d === 'number' && parsed.s > 0
      ? { s: parsed.s, d: parsed.d }
      : null
  } catch {
    return null
  }
}

interface Replay {
  memory: Pick<CardMemory, 'stability' | 'difficulty' | 'stabilityFast' | 'lastReview'>
  logs: ReviewLog[]
}

/** Answers the card's history again in order, which gives its memory and Ebbflow's logs. */
function replay(
  scheduler: Scheduler,
  blank: Card,
  history: readonly AnkiReview[],
  logId: (review: AnkiReview) => string,
): Replay | null {
  const answers = history.filter((review) => isRating(review.ease) && review.type !== 4)
  if (answers.length === 0) return null
  let card: Card = { ...blank, ...newCardMemory(answers[0]!.id) }
  const logs: ReviewLog[] = []
  for (const review of answers) {
    // Two answers in the same millisecond cannot happen in time; keep the order anyway.
    const at = Math.max(review.id, (card.lastReview ?? 0) + 1)
    const result = scheduler.review(card, review.ease as Rating, at)
    logs.push({ ...result.log, id: logId(review), durationMs: Math.max(0, review.time) })
    card = result.card
  }
  const memory: Replay['memory'] = {
    stability: card.stability,
    difficulty: card.difficulty,
    lastReview: card.lastReview,
  }
  if (card.stabilityFast !== undefined) memory.stabilityFast = card.stabilityFast
  return { memory, logs }
}

// ---- the import ----------------------------------------------------------------------

export async function readAnkiPackage(
  data: Uint8Array,
  sql: SqlJsStatic,
  options: { fileName?: string; now?: number } = {},
): Promise<AnkiImport> {
  const now = options.now ?? Date.now()
  const fallbackDeck =
    (options.fileName ?? 'Anki').replace(/\.(apkg|colpkg)$/i, '').trim() || 'Anki'
  const pkg = await openPackage(data)

  let database: Database
  try {
    database = new sql.Database(pkg.collection)
    replaceAnkiCollation(database)
    database.exec('select count(*) from notes')
  } catch {
    throw new AnkiImportError(
      t(
        'อ่านข้อมูลในสำรับนี้ไม่ได้ ไฟล์อาจเสียหาย',
        'Could not read the data in this deck. The file may be corrupted.',
      ),
    )
  }

  try {
    const models = readModels(database)
    const deckNames = readDecks(database)
    const [col] = rows<{ crt: number }>(database, 'select crt from col')
    const collectionStart = col?.crt ?? Math.floor(now / 1000)
    const notes = rows<AnkiNote>(
      database,
      'select id, guid, mid, mod, tags, flds from notes',
    )
    const cards = rows<AnkiCard>(
      database,
      'select id, nid, did, ord, mod, type, queue, due, ivl, factor, reps, lapses, odue, odid, flags, data from cards',
    )
    const reviews = rows<AnkiReview>(
      database,
      'select id, cid, ease, time, type from revlog order by id',
    )

    // Images and sounds the notes use, renamed by their content like pasted images (Anki
    // names may hold any text). Unused files are never unpacked.
    const shown = new Set(notes.flatMap((note) => imageSources(note.flds)))
    const played = new Set(notes.flatMap((note) => soundSources(note.flds)))
    const mimeOf = (name: string) => {
      const extension = extensionOf(name)
      if (shown.has(name) && IMAGE_MIME[extension]) return IMAGE_MIME[extension]
      if (played.has(name) && AUDIO_MIME[extension]) return AUDIO_MIME[extension]
      return undefined
    }
    const used = [...pkg.media].filter(([, name]) => mimeOf(name))
    const mediaBytes = pkg.readMedia(new Set(used.map(([entry]) => entry)))
    const mediaNames = new Map<string, string>()
    const media: ImportBundle['media'] = []
    for (const [entry, name] of used) {
      const extension = extensionOf(name)
      const mime = mimeOf(name)!
      const bytes = mediaBytes.get(entry)
      if (!bytes) continue
      if (mime.startsWith('audio/') && bytes.length > MAX_SOUND_BYTES) continue
      const stored = `${(await sha256Hex(bytes)).slice(0, 32)}.${extension === 'jpeg' ? 'jpg' : extension}`
      mediaNames.set(name, stored)
      if (!media.some((item) => item.name === stored)) {
        media.push({
          name: stored,
          mime,
          blob: new Blob([new Uint8Array(bytes)], { type: mime }),
        })
      }
    }

    const cardsByNote = new Map<number, AnkiCard[]>()
    for (const card of cards) {
      const list = cardsByNote.get(card.nid)
      if (list) list.push(card)
      else cardsByNote.set(card.nid, [card])
    }
    const reviewsByCard = new Map<number, AnkiReview[]>()
    for (const review of reviews) {
      const list = reviewsByCard.get(review.cid)
      if (list) list.push(review)
      else reviewsByCard.set(review.cid, [review])
    }

    // Full history for every card with progress → FSRS-7 from the replay. Otherwise the
    // imported decks get FSRS-6 settings, whose memory model needs no fast trace.
    const scheduled = cards.filter((card) => card.type !== 0)
    const complete = scheduled.every((card) => {
      const history = (reviewsByCard.get(card.id) ?? []).filter((r) => isRating(r.ease))
      return history.length > 0 && history[0]!.type === 0
    })
    const fsrsVersion: FsrsVersion = complete ? 'FSRS-7' : 'FSRS-6'
    // One shared preset for every Anki import. Dated at zero so a later import never
    // overwrites changes the user has made to it.
    const config: DeckConfig | null = complete
      ? null
      : {
          id: ANKI_CONFIG_ID,
          ...DEFAULT_DECK_CONFIG,
          name: t('นำเข้าจาก Anki', 'Imported from Anki'),
          fsrsVersion: 'FSRS-6',
          updatedAt: 0,
        }
    const scheduler =
      scheduled.length > 0
        ? await createScheduler({
            ...DEFAULT_DECK_CONFIG,
            fsrsVersion,
            enableFuzz: false,
          })
        : null

    // New cards keep Anki's order: their creation times follow Anki's new-card positions.
    const newOrder = new Map(
      cards
        .filter((card) => card.type === 0)
        .toSorted((a, b) => a.due - b.due || a.id - b.id)
        .map((card, rank) => [card.id, rank]),
    )

    const decks = new Map<string, Deck>()
    const deckFor = (ankiDeckId: number): Deck => {
      let name =
        ankiDeckId === 1 ? fallbackDeck : (deckNames.get(ankiDeckId) ?? fallbackDeck)
      if (name === 'Default') name = fallbackDeck
      try {
        name = normalizeDeckName(name)
      } catch {
        name = fallbackDeck
      }
      let deck = decks.get(name)
      if (!deck) {
        deck = {
          id: newId(),
          name,
          configId: config?.id ?? DEFAULT_CONFIG_ID,
          createdAt: now,
          updatedAt: now,
        }
        decks.set(name, deck)
      }
      return deck
    }

    const bundleNotes: Note[] = []
    const bundleCards: Card[] = []
    const bundleLogs: ReviewLog[] = []
    let skippedNotes = 0
    let missingSounds = 0
    let estimatedCards = 0

    for (const ankiNote of notes) {
      const model = models.get(ankiNote.mid) ?? PLAIN_MODEL
      const noteCards = (cardsByNote.get(ankiNote.id) ?? []).toSorted(
        (a, b) => a.ord - b.ord,
      )
      if (noteCards.length === 0 || model.unsupported) {
        skippedNotes++
        continue
      }
      if (soundSources(ankiNote.flds).some((name) => !storedName(name, mediaNames))) {
        missingSounds++
      }
      const fields = ankiNote.flds
        .split('\x1f')
        .map((field) => rewriteField(field, mediaNames))
      const join = (parts: string[]) =>
        parts.filter((field) => !isBlank(field)).join('<br><br>')
      const [first = '', ...rest] = fields
      const others = join(rest)

      const type: Note['type'] = model.cloze
        ? 'cloze'
        : model.reversed && noteCards.some((card) => card.ord === 1)
          ? 'basic-reversed'
          : 'basic'
      const ordinals =
        type === 'cloze' ? clozeNumbers(first) : type === 'basic-reversed' ? [0, 1] : [0]
      const layout = model.layout
      const front = layout ? join(layout.front.map((i) => fields[i] ?? '')) : first
      const back = layout ? join(layout.back.map((i) => fields[i] ?? '')) : others
      if (isBlank(front) || ordinals.length === 0) {
        skippedNotes++
        continue
      }

      const firstCard = noteCards[0]!
      const deck = deckFor(firstCard.odid || firstCard.did)
      const noteId: ID = `anki-${ankiNote.guid}`
      // Without Anki's modification time, the creation time keeps a re-import unchanged.
      const noteTime = ankiNote.mod > 0 ? ankiNote.mod * 1000 : ankiNote.id
      bundleNotes.push({
        id: noteId,
        deckId: deck.id,
        type,
        fields:
          type === 'cloze'
            ? { Text: first, Extra: others }
            : { Front: front, Back: back },
        tags: ankiNote.tags.split(/\s+/).filter(Boolean),
        createdAt: ankiNote.id,
        updatedAt: noteTime,
      })

      for (const ordinal of ordinals) {
        const ankiCard = noteCards.find(
          (card) => (type === 'cloze' ? card.ord + 1 : card.ord) === ordinal,
        )
        const rank = ankiCard ? (newOrder.get(ankiCard.id) ?? 0) : newOrder.size
        const blank: Card = {
          ...newCardMemory(now),
          id: `anki-${ankiNote.guid}-${ordinal}`,
          noteId,
          deckId: deck.id,
          ordinal,
          reps: 0,
          lapses: 0,
          suspended: false,
          createdAt: now + rank,
          updatedAt: ankiCard
            ? ankiCard.mod > 0
              ? ankiCard.mod * 1000
              : ankiCard.id
            : noteTime,
        }
        if (!ankiCard) {
          bundleCards.push(blank)
          continue
        }
        const flag = ankiCard.flags & 7
        const card: Card = {
          ...blank,
          reps: ankiCard.reps,
          lapses: ankiCard.lapses,
          suspended: ankiCard.queue === -1,
          ...(flag >= 1 && flag <= 4 ? { flag: flag as Card['flag'] } : {}),
        }
        if (ankiCard.type === 0 || !scheduler) {
          bundleCards.push(card)
          continue
        }

        const history = reviewsByCard.get(ankiCard.id) ?? []
        const replayed = replay(
          scheduler,
          card,
          history,
          (review) => `anki-${ankiNote.guid}-${ordinal}-${review.id}`,
        )
        bundleLogs.push(...(replayed?.logs ?? []))
        const fromAnki = fsrsVersion === 'FSRS-6' ? fsrsFromData(ankiCard.data) : null
        let memory: Pick<CardMemory, 'stability' | 'difficulty' | 'stabilityFast'>
        if (fromAnki) memory = { stability: fromAnki.s, difficulty: fromAnki.d }
        else if (replayed) memory = replayed.memory
        else {
          memory = estimateMemory(ankiCard)
          estimatedCards++
        }

        const state = ankiCard.type as CardState
        const due = dueMs(
          ankiCard.odid ? ankiCard.odue || ankiCard.due : ankiCard.due,
          collectionStart,
        )
        const lastReview =
          replayed?.memory.lastReview ??
          (state === CardState.Review
            ? due - Math.max(ankiCard.ivl, 1) * DAY_SECONDS * 1000
            : now)
        bundleCards.push({
          ...card,
          ...memory,
          due,
          lastReview: Math.min(lastReview, now),
          state,
          scheduleStatus: statusOf(state),
          scheduledDays: state === CardState.Review ? Math.max(ankiCard.ivl, 0) : 0,
          learningStep: 0,
        })
      }
    }

    const usedDecks = [...decks.values()]
    return {
      bundle: {
        decks: usedDecks,
        deckConfigs: config ? [config] : [],
        notes: bundleNotes,
        cards: bundleCards,
        reviewLogs: bundleLogs,
        media,
      },
      summary: {
        deckNames: usedDecks.map((deck) => deck.name).toSorted(),
        notes: bundleNotes.length,
        cards: bundleCards.length,
        reviews: bundleLogs.length,
        images: media.filter((item) => item.mime.startsWith('image/')).length,
        sounds: media.filter((item) => item.mime.startsWith('audio/')).length,
        skippedNotes,
        missingSounds,
        scheduledCards: bundleCards.filter((card) => card.state !== CardState.New).length,
        estimatedCards,
        fsrsVersion,
      },
    }
  } finally {
    database.close()
  }
}
