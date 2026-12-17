// A backup file holding one deck studied by the simulated learner, for loading realistic
// history into the app through its restore screen.

import type { BackupPayload } from '@/lib/backup'
import { DEFAULT_CONFIG_ID, type Deck, type Note } from '@/db/types'
import { simulateHistory } from './simulate-history'

export const SIMULATED_DECK_ID = 'sim-deck'
export const SIMULATED_DECK_NAME = 'คำศัพท์จำลอง'

/** `days` of study ending yesterday, so the history is recent when the test runs. */
export async function simulatedBackup({
  days = 150,
  seed = 1,
}: { days?: number; seed?: number } = {}): Promise<BackupPayload> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = today.getTime() - days * 86_400_000
  const { cards, logs } = await simulateHistory({
    deckId: SIMULATED_DECK_ID,
    start,
    days,
    seed,
  })
  const deck: Deck = {
    id: SIMULATED_DECK_ID,
    name: SIMULATED_DECK_NAME,
    configId: DEFAULT_CONFIG_ID,
    createdAt: start,
    updatedAt: start,
  }
  const notes: Note[] = cards.map((card, i) => ({
    id: card.noteId,
    deckId: SIMULATED_DECK_ID,
    type: 'basic',
    fields: { Front: `คำที่ ${i + 1}`, Back: `ความหมาย ${i + 1}` },
    tags: [],
    createdAt: card.createdAt,
    updatedAt: card.createdAt,
  }))
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    decks: [deck],
    deckConfigs: [],
    notes,
    cards,
    reviewLogs: logs,
    media: [],
  }
}
