import { DEFAULT_CONFIG_ID } from '@/db/db'
import type {
  Card,
  CardMemory,
  Deck,
  DeckConfig,
  Note,
  NoteType,
  ReviewLog,
  Step,
} from '@/db/types'
import { sanitizeHtml, textToHtml } from '@/lib/html'
import { t } from '@/lib/i18n'
import { isMediaName, isSoundName } from '@/lib/media-name'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { parseSteps } from '@/scheduler/steps'
import type { ImportBundle } from './collection'

/**
 * Reads an Ebbflow backup file (versions 1–3, see `backup.ts`) into an import bundle.
 * The file may come from anywhere, so every record is checked: a broken record makes the
 * whole file fail with a message, rather than half a backup being restored.
 */

export interface BackupFile {
  version: 1 | 2 | 3
  exportedAt: number | null
  bundle: ImportBundle
}

const notABackup = () =>
  t('ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลของ Ebbflow', 'This file is not an Ebbflow backup file')

type Raw = Record<string, unknown>

function isObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(whatTh: string, whatEn: string, index: number): never {
  throw new Error(
    t(
      `ไฟล์สำรองข้อมูลเสียหาย (${whatTh} รายการที่ ${index + 1})`,
      `Backup file is corrupted (${whatEn} item ${index + 1})`,
    ),
  )
}

function list(raw: Raw, key: string): unknown[] {
  const value = raw[key]
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error(notABackup())
  return value
}

const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const optNum = (v: unknown) => (num(v) ? v : undefined)

function deckFrom(item: unknown, i: number): Deck {
  if (!isObject(item) || !str(item.id) || !str(item.name) || !num(item.updatedAt))
    fail('สำรับ', 'deck', i)
  const deck: Deck = {
    id: item.id,
    name: item.name,
    configId: str(item.configId) ? item.configId : DEFAULT_CONFIG_ID,
    createdAt: optNum(item.createdAt) ?? item.updatedAt,
    updatedAt: item.updatedAt,
  }
  if (str(item.description)) deck.description = item.description
  if (num(item.deletedAt)) deck.deletedAt = item.deletedAt
  return deck
}

function steps(value: unknown, fallback: Step[]): Step[] {
  if (!Array.isArray(value) || !value.every((s) => typeof s === 'string')) return fallback
  return parseSteps(value.join(' ')) ?? fallback
}

function configFrom(item: unknown, i: number): DeckConfig {
  if (!isObject(item) || !str(item.id) || !num(item.updatedAt))
    fail('การตั้งค่า', 'config', i)
  const d = DEFAULT_DECK_CONFIG
  const inRange = (v: unknown, min: number, max: number, fallback: number) =>
    num(v) && v >= min && v <= max ? v : fallback
  return {
    id: item.id,
    name: str(item.name) ? item.name : d.name,
    newPerDay: inRange(item.newPerDay, 0, 9999, d.newPerDay),
    reviewsPerDay: inRange(item.reviewsPerDay, 0, 99_999, d.reviewsPerDay),
    newCardOrder: item.newCardOrder === 'random' ? 'random' : 'sequential',
    reviewCardOrder: item.reviewCardOrder === 'random' ? 'random' : 'due',
    fsrsVersion: item.fsrsVersion === 'FSRS-6' ? 'FSRS-6' : 'FSRS-7',
    desiredRetention: inRange(item.desiredRetention, 0.7, 0.97, d.desiredRetention),
    maximumInterval: inRange(item.maximumInterval, 1, 36_500, d.maximumInterval),
    learningSteps: steps(item.learningSteps, d.learningSteps),
    relearningSteps: steps(item.relearningSteps, d.relearningSteps),
    allowModelOverride:
      typeof item.allowModelOverride === 'boolean'
        ? item.allowModelOverride
        : d.allowModelOverride,
    autoplayAudio: item.autoplayAudio !== false,
    enableFuzz: typeof item.enableFuzz === 'boolean' ? item.enableFuzz : d.enableFuzz,
    weights:
      Array.isArray(item.weights) && item.weights.every(num)
        ? (item.weights as number[])
        : null,
    updatedAt: item.updatedAt,
  }
}

const NOTE_TYPES: readonly NoteType[] = ['basic', 'basic-reversed', 'cloze']

function noteFrom(item: unknown, i: number, plainText: boolean): Note {
  if (
    !isObject(item) ||
    !str(item.id) ||
    !str(item.deckId) ||
    !NOTE_TYPES.includes(item.type as NoteType) ||
    !isObject(item.fields) ||
    !num(item.updatedAt)
  )
    fail('โน้ต', 'note', i)
  const fields: Record<string, string> = {}
  for (const [key, value] of Object.entries(item.fields)) {
    if (typeof value !== 'string') fail('โน้ต', 'note', i)
    fields[key] = plainText ? textToHtml(value) : value
  }
  const note: Note = {
    id: item.id,
    deckId: item.deckId,
    type: item.type as NoteType,
    fields,
    tags: Array.isArray(item.tags) ? item.tags.filter(str) : [],
    createdAt: optNum(item.createdAt) ?? item.updatedAt,
    updatedAt: item.updatedAt,
  }
  if (num(item.deletedAt)) note.deletedAt = item.deletedAt
  return note
}

function memoryFrom(item: Raw): CardMemory | null {
  const state = item.state
  if (state !== 0 && state !== 1 && state !== 2 && state !== 3) return null
  if (!num(item.due) || !num(item.stability) || !num(item.difficulty)) return null
  const status = item.scheduleStatus
  const memory: CardMemory = {
    due: item.due,
    lastReview: num(item.lastReview) ? item.lastReview : null,
    stability: item.stability,
    difficulty: item.difficulty,
    state,
    scheduleStatus:
      status === 'new' || status === 'learning' || status === 'review'
        ? status
        : state === 0
          ? 'new'
          : state === 2
            ? 'review'
            : 'learning',
    scheduledDays: optNum(item.scheduledDays) ?? 0,
    learningStep: optNum(item.learningStep) ?? 0,
  }
  if (num(item.stabilityFast)) memory.stabilityFast = item.stabilityFast
  return memory
}

function cardFrom(item: unknown, i: number): Card {
  if (!isObject(item) || !str(item.id) || !str(item.noteId) || !str(item.deckId))
    fail('การ์ด', 'card', i)
  const memory = memoryFrom(item)
  if (!memory || !num(item.ordinal) || !num(item.updatedAt)) fail('การ์ด', 'card', i)
  const card: Card = {
    ...memory,
    id: item.id,
    noteId: item.noteId,
    deckId: item.deckId,
    ordinal: item.ordinal,
    reps: optNum(item.reps) ?? 0,
    lapses: optNum(item.lapses) ?? 0,
    suspended: item.suspended === true,
    createdAt: optNum(item.createdAt) ?? item.updatedAt,
    updatedAt: item.updatedAt,
  }
  if (num(item.buriedUntil)) card.buriedUntil = item.buriedUntil
  if (item.flag === 1 || item.flag === 2 || item.flag === 3 || item.flag === 4)
    card.flag = item.flag
  if (num(item.deletedAt)) card.deletedAt = item.deletedAt
  return card
}

function logFrom(item: unknown, i: number): ReviewLog {
  if (
    !isObject(item) ||
    !str(item.id) ||
    !str(item.cardId) ||
    !str(item.noteId) ||
    !str(item.deckId) ||
    !num(item.reviewedAt) ||
    (item.rating !== 1 && item.rating !== 2 && item.rating !== 3 && item.rating !== 4) ||
    !isObject(item.before)
  )
    fail('ประวัติการทบทวน', 'review log', i)
  const before = memoryFrom(item.before)
  if (!before) fail('ประวัติการทบทวน', 'review log', i)
  return {
    id: item.id,
    cardId: item.cardId,
    noteId: item.noteId,
    deckId: item.deckId,
    rating: item.rating,
    reviewedAt: item.reviewedAt,
    durationMs: optNum(item.durationMs) ?? 0,
    before,
  }
}

function base64ToBlob(data: string, mime: string): Blob {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

function mediaFrom(item: unknown, i: number): ImportBundle['media'][number] {
  if (
    !isObject(item) ||
    !str(item.name) ||
    !str(item.mime) ||
    !(
      (isMediaName(item.name) && item.mime.startsWith('image/')) ||
      (isSoundName(item.name) && item.mime.startsWith('audio/'))
    ) ||
    typeof item.data !== 'string'
  )
    fail('รูปภาพ', 'media', i)
  try {
    return { name: item.name, mime: item.mime, blob: base64ToBlob(item.data, item.mime) }
  } catch {
    fail('รูปภาพ', 'media', i)
  }
}

export const recordReaders = {
  decks: deckFrom,
  deckConfigs: configFrom,
  cards: cardFrom,
  reviewLogs: logFrom,
  notes(item: unknown, i: number) {
    const note = noteFrom(item, i, false)
    for (const [name, html] of Object.entries(note.fields))
      note.fields[name] = sanitizeHtml(html)
    return note
  },
  media: mediaFrom,
  undo(item: unknown, i: number) {
    if (!isObject(item) || !str(item.id) || !num(item.updatedAt)) fail('เลิกทำ', 'undo', i)
    return { id: item.id, updatedAt: item.updatedAt }
  },
}

/** Parses a backup file's text. Throws an Error with a message for the user. */
export function parseBackupFile(text: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error(notABackup())
  }
  if (!isObject(raw) || !Array.isArray(raw.decks) || !Array.isArray(raw.cards)) {
    throw new Error(notABackup())
  }
  const version = raw.version
  if (version !== 1 && version !== 2 && version !== 3) {
    throw new Error(
      num(version) && version > 3
        ? t(
            'ไฟล์สำรองนี้มาจาก Ebbflow รุ่นที่ใหม่กว่า ลองรีเฟรชหน้าเว็บแล้วเปิดอีกครั้ง',
            'This backup is from a newer version of Ebbflow. Refresh the page and try again.',
          )
        : notABackup(),
    )
  }

  const exported = typeof raw.exportedAt === 'string' ? Date.parse(raw.exportedAt) : NaN
  return {
    version,
    exportedAt: Number.isNaN(exported) ? null : exported,
    bundle: {
      decks: list(raw, 'decks').map(deckFrom),
      deckConfigs: list(raw, 'deckConfigs').map(configFrom),
      // v1 stored plain text; later versions store HTML.
      notes: list(raw, 'notes').map((item, i) => noteFrom(item, i, version === 1)),
      cards: list(raw, 'cards').map(cardFrom),
      reviewLogs: list(raw, 'reviewLogs').map(logFrom),
      media: list(raw, 'media').map(mediaFrom),
    },
  }
}
