// A large collection for speed tests: thousands of cards with a year or more of answers,
// spread over a parent deck and its children. Each card's history is simulated on its own
// (the same learner as simulate-history.ts), so building 50,000 cards takes seconds.

import { FSRS6_MODEL_BOUNDS, FSRS6Algorithm } from 'ts-fsrs/models/fsrs-6'
import type { BackupPayload } from '@/lib/backup'
import {
  type Card,
  DEFAULT_CONFIG_ID,
  type Deck,
  type Note,
  Rating,
  type ReviewLog,
} from '@/db/types'
import { learningDayStart } from '@/lib/time'
import {
  DEFAULT_DECK_CONFIG,
  DEFAULT_ROLLOVER_HOUR,
  newCardMemory,
} from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'
import { random, TRUE_WEIGHTS } from './simulate-history'

const DAY = 86_400_000
const MINUTE = 60_000

export const LARGE_PARENT_ID = 'large-parent'
export const LARGE_PARENT_NAME = 'คลังใหญ่'

export interface LargeCollectionOptions {
  cards: number
  /** Days of study, ending yesterday. */
  days?: number
  /** Child decks of the parent deck; the cards are spread over them. */
  childDecks?: number
  seed?: number
  /** Midnight of today; defaults to the real today. */
  today?: number
}

export interface LargeCollection {
  decks: Deck[]
  notes: Note[]
  cards: Card[]
  logs: ReviewLog[]
}

export async function largeCollection({
  cards: total,
  days = 365,
  childDecks = 4,
  seed = 1,
  today = startOfToday(),
}: LargeCollectionOptions): Promise<LargeCollection> {
  const rand = random(seed)
  const scheduler = await createScheduler({ ...DEFAULT_DECK_CONFIG, enableFuzz: false })
  const truth = new FSRS6Algorithm([...TRUE_WEIGHTS], true, FSRS6_MODEL_BOUNDS)
  const start = today - days * DAY
  // New cards arrive over the first three quarters of the period; the rest is reviews.
  const newPerDay = Math.ceil(total / Math.max(1, Math.floor(days * 0.75)))

  const decks: Deck[] = [
    deck(LARGE_PARENT_ID, LARGE_PARENT_NAME, start),
    ...Array.from({ length: childDecks }, (_, i) =>
      deck(`large-${i + 1}`, `${LARGE_PARENT_NAME}::ชุดที่ ${i + 1}`, start),
    ),
  ]
  const notes: Note[] = []
  const cards: Card[] = []
  const logs: ReviewLog[] = []

  for (let n = 0; n < total; n++) {
    const deckId = childDecks > 0 ? `large-${(n % childDecks) + 1}` : LARGE_PARENT_ID
    const introduced =
      start + Math.floor(n / newPerDay) * DAY + 9 * 60 * MINUTE + (n % newPerDay) * 20_000
    let card: Card = {
      ...newCardMemory(introduced),
      id: `large-card-${n}`,
      noteId: `large-note-${n}`,
      deckId,
      ordinal: 0,
      reps: 0,
      lapses: 0,
      suspended: false,
      createdAt: introduced,
      updatedAt: introduced,
    }
    notes.push({
      id: card.noteId,
      deckId,
      type: 'basic',
      fields: { Front: `<p>คำที่ ${n + 1}</p>`, Back: `<p>ความหมาย ${n + 1}</p>` },
      tags: n % 3 === 0 ? ['คำนาม'] : [],
      createdAt: introduced,
      updatedAt: introduced,
    })

    let memory: { stability: number; difficulty: number; at: number } | null = null
    let now = introduced
    while (now < today) {
      let rating: Rating
      if (!memory) {
        const r = rand()
        rating =
          r < 0.25
            ? Rating.Again
            : r < 0.35
              ? Rating.Hard
              : r < 0.9
                ? Rating.Good
                : Rating.Easy
      } else if (
        rand() >= truth.forgetting_curve((now - memory.at) / DAY, memory.stability)
      ) {
        rating = Rating.Again
      } else {
        const r = rand()
        rating = r < 0.1 ? Rating.Hard : r < 0.92 ? Rating.Good : Rating.Easy
      }
      const elapsedDays: number = memory
        ? Math.floor(now / DAY) - Math.floor(memory.at / DAY)
        : 0
      const next: { stability: number; difficulty: number } = truth.next_state(
        memory,
        elapsedDays,
        rating,
      )
      memory = { ...next, at: now }

      const result = scheduler.review(card, rating, now)
      card = result.card
      logs.push({
        ...result.log,
        id: `large-log-${logs.length}`,
        durationMs: 3000 + Math.floor(rand() * 9000),
      })
      now = Math.max(card.due, now + 10_000)
    }
    cards.push(card)
  }
  return { decks, notes, cards, logs }
}

/** The collection as a backup file, to load it through the restore screen. */
export async function largeBackup(
  options: LargeCollectionOptions,
): Promise<BackupPayload> {
  const { decks, notes, cards, logs } = await largeCollection(options)
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    decks,
    deckConfigs: [],
    notes,
    cards,
    reviewLogs: logs,
    media: [],
  }
}

function deck(id: string, name: string, at: number): Deck {
  return { id, name, configId: DEFAULT_CONFIG_ID, createdAt: at, updatedAt: at }
}

function startOfToday(): number {
  return learningDayStart(Date.now(), DEFAULT_ROLLOVER_HOUR)
}
