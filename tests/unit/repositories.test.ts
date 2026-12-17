import { Dexie } from 'dexie'
import { db, DEFAULT_CONFIG_ID, EbbflowDB } from '@/db/db'
import {
  addTagsToNotes,
  createDeck,
  createDeckWithNotes,
  createNote,
  deleteDeck,
  deleteNote,
  deleteNotes,
  ensureDefaultConfig,
  getDeck,
  listCardsByDeck,
  listDecks,
  listNotesByDeck,
  listTodayLogsByDeck,
  moveNotes,
  parseTags,
  readDeckConfig,
  recordReview,
  removeTagsFromNotes,
  resetDeckOptions,
  restoreDeck,
  restoreNotes,
  saveDeckOptions,
  setCardsSuspended,
  undoReview,
  updateDeck,
  updateNote,
} from '@/db/repositories'
import { CardState, Rating } from '@/db/types'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'

const NOW = new Date('2026-03-10T12:00:00').getTime()
let database: EbbflowDB

beforeEach(() => {
  database = new EbbflowDB(`repo-test-${crypto.randomUUID()}`)
})

afterEach(async () => {
  database.close()
  await Dexie.delete(database.name)
})

describe('database schema', () => {
  it('exposes the planned tables on the shared instance', () => {
    expect(db.tables.map((t) => t.name).toSorted()).toEqual(
      [
        'cards',
        'deckConfigs',
        'decks',
        'media',
        'notes',
        'reviewLogs',
        'syncMeta',
        'syncState',
        'undo',
      ].toSorted(),
    )
  })
})

describe('deck repository', () => {
  it('creates the default config once and links new decks to it', async () => {
    const first = await createDeck({ name: '  Japanese  ' }, NOW, database)
    await createDeck({ name: 'Thai', description: ' vocab ' }, NOW + 1, database)

    expect(first.name).toBe('Japanese')
    expect(first.configId).toBe(DEFAULT_CONFIG_ID)
    expect(await database.deckConfigs.count()).toBe(1)
    const decks = await listDecks(database)
    expect(decks.map((d) => d.name)).toEqual(['Japanese', 'Thai'])
    expect(decks[1]?.description).toBe('vocab')
  })

  it('rejects blank names', async () => {
    await expect(createDeck({ name: '   ' }, NOW, database)).rejects.toThrow(
      'กรุณาระบุชื่อสำรับ',
    )
  })

  it('renames and clears the description', async () => {
    const deck = await createDeck({ name: 'A', description: 'old' }, NOW, database)
    const updated = await updateDeck(
      deck.id,
      { name: 'B', description: '' },
      NOW + 5,
      database,
    )
    expect(updated).toMatchObject({ name: 'B', updatedAt: NOW + 5 })
    expect(updated.description).toBeUndefined()
    await expect(updateDeck(deck.id, { name: ' ' }, NOW, database)).rejects.toThrow(
      'กรุณาระบุชื่อสำรับ',
    )
  })

  it('soft-deletes a deck with its notes and cards', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const other = await createDeck({ name: 'B' }, NOW, database)
    await createNote(
      { deckId: deck.id, type: 'basic-reversed', front: 'f', back: 'b' },
      NOW,
      database,
    )
    await createNote(
      { deckId: other.id, type: 'basic', front: 'x', back: 'y' },
      NOW,
      database,
    )

    await deleteDeck(deck.id, NOW + 10, database)

    expect(await getDeck(deck.id, database)).toBeUndefined()
    expect((await listDecks(database)).map((d) => d.id)).toEqual([other.id])
    expect(await listNotesByDeck(deck.id, database)).toEqual([])
    expect(await listCardsByDeck(deck.id, database)).toEqual([])
    // Rows stay for sync, marked deleted.
    const raw = await database.cards.where('deckId').equals(deck.id).toArray()
    expect(raw).toHaveLength(2)
    expect(raw.every((c) => c.deletedAt === NOW + 10)).toBe(true)
    expect(await listCardsByDeck(other.id, database)).toHaveLength(1)
  })

  it('creates a deck with initial notes and cards atomically', async () => {
    const result = await createDeckWithNotes(
      {
        name: 'Starter',
        description: 'Ready deck',
        notes: [
          { type: 'basic', front: 'Q1', back: 'A1', tags: ['tag1'] },
          { type: 'basic-reversed', front: 'Q2', back: 'A2' },
        ],
      },
      NOW,
      database,
    )

    expect(result.noteCount).toBe(2)
    expect(result.cardCount).toBe(3)
    expect(await database.decks.count()).toBe(1)
    expect(await listNotesByDeck(result.deck.id, database)).toHaveLength(2)
    expect(await listCardsByDeck(result.deck.id, database)).toHaveLength(3)

    await expect(
      createDeckWithNotes(
        {
          name: 'Broken',
          notes: [
            { type: 'basic', front: 'ok', back: 'ok' },
            { type: 'basic', front: ' ', back: 'missing front' },
          ],
        },
        NOW,
        database,
      ),
    ).rejects.toThrow('กรุณากรอกข้อความด้านหน้า')

    expect(await database.decks.count()).toBe(1)
    expect(await database.notes.count()).toBe(2)
    expect(await database.cards.count()).toBe(3)
  })
})

describe('note repository', () => {
  it('creates one card for Basic and two for Basic + Reversed', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const basic = await createNote(
      {
        deckId: deck.id,
        type: 'basic',
        front: ' cat ',
        back: ' แมว ',
        tags: [' a ', ''],
      },
      NOW,
      database,
    )
    const reversed = await createNote(
      { deckId: deck.id, type: 'basic-reversed', front: 'dog', back: 'หมา' },
      NOW + 1,
      database,
    )

    expect(basic.note.fields).toEqual({ Front: 'cat', Back: 'แมว' })
    expect(basic.note.tags).toEqual(['a'])
    expect(basic.cards.map((c) => c.ordinal)).toEqual([0])
    expect(reversed.cards.map((c) => c.ordinal)).toEqual([0, 1])
    for (const card of [...basic.cards, ...reversed.cards]) {
      expect(card).toMatchObject({
        deckId: deck.id,
        state: CardState.New,
        due: card.createdAt,
        reps: 0,
        lapses: 0,
        suspended: false,
      })
    }
    expect(await listCardsByDeck(deck.id, database)).toHaveLength(3)
    // Newest first.
    expect((await listNotesByDeck(deck.id, database)).map((n) => n.id)).toEqual([
      reversed.note.id,
      basic.note.id,
    ])
  })

  it('rejects empty sides without writing anything', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    await expect(
      createNote(
        { deckId: deck.id, type: 'basic', front: ' ', back: 'b' },
        NOW,
        database,
      ),
    ).rejects.toThrow('กรุณากรอกข้อความด้านหน้า')
    expect(await database.notes.count()).toBe(0)
    expect(await database.cards.count()).toBe(0)
  })

  it('converts between Basic and Basic + Reversed, restoring the reverse card', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const { note, cards } = await createNote(
      { deckId: deck.id, type: 'basic', front: 'f', back: 'b' },
      NOW,
      database,
    )

    const toReversed = await updateNote(
      note.id,
      { type: 'basic-reversed', back: 'b2' },
      NOW + 1,
      database,
    )
    expect(toReversed.note).toMatchObject({
      type: 'basic-reversed',
      fields: { Back: 'b2' },
    })
    expect(toReversed.cards.map((c) => c.ordinal)).toEqual([0, 1])
    expect(toReversed.cards[0]?.id).toBe(cards[0]?.id)
    const reverseId = toReversed.cards[1]?.id

    const toBasic = await updateNote(note.id, { type: 'basic' }, NOW + 2, database)
    expect(toBasic.cards.map((c) => c.ordinal)).toEqual([0])
    expect(await listCardsByDeck(deck.id, database)).toHaveLength(1)

    const back = await updateNote(note.id, { type: 'basic-reversed' }, NOW + 3, database)
    expect(back.cards[1]?.id).toBe(reverseId) // review history kept
    expect(back.cards[1]?.deletedAt).toBeUndefined()
    expect(await listCardsByDeck(deck.id, database)).toHaveLength(2)
  })

  it('soft-deletes a note and its cards', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const { note } = await createNote(
      { deckId: deck.id, type: 'basic-reversed', front: 'f', back: 'b' },
      NOW,
      database,
    )
    await deleteNote(note.id, NOW + 1, database)
    expect(await listNotesByDeck(deck.id, database)).toEqual([])
    expect(await listCardsByDeck(deck.id, database)).toEqual([])
    await expect(updateNote(note.id, { front: 'x' }, NOW, database)).rejects.toThrow(
      'ไม่พบโน้ตที่ต้องการแก้ไข',
    )
  })
})

describe('deck configs', () => {
  it('readDeckConfig falls back to defaults without writing', async () => {
    const config = await readDeckConfig('missing', database)
    expect(config).toMatchObject(DEFAULT_DECK_CONFIG)
    expect(await database.deckConfigs.count()).toBe(0)
    await ensureDefaultConfig(NOW, database)
    expect(await database.deckConfigs.count()).toBe(1)
  })
})

describe('review transaction', () => {
  it('updates the card and appends a log atomically, and undo reverts both', async () => {
    const scheduler = await createScheduler(DEFAULT_DECK_CONFIG)
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const {
      cards: [card],
    } = await createNote(
      { deckId: deck.id, type: 'basic', front: 'f', back: 'b' },
      NOW,
      database,
    )
    if (!card) throw new Error('card missing')

    const reviewAt = NOW + 60_000
    const result = await recordReview(
      { card, rating: Rating.Good, scheduler, now: reviewAt, durationMs: 4321.6 },
      database,
    )

    const stored = await database.cards.get(card.id)
    expect(stored).toEqual(result.card)
    expect(stored?.reps).toBe(1)
    expect(stored?.updatedAt).toBe(reviewAt)
    expect(stored?.due).toBeGreaterThan(reviewAt)

    const logs = await listTodayLogsByDeck(deck.id, reviewAt, 4, database)
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({
      id: result.log.id,
      cardId: card.id,
      noteId: card.noteId,
      rating: Rating.Good,
      reviewedAt: reviewAt,
      durationMs: 4322,
      before: { state: CardState.New },
    })

    await expect(
      recordReview(
        { card, rating: Rating.Good, scheduler, now: reviewAt + 1, durationMs: 2000 },
        database,
      ),
    ).rejects.toThrow(/เปลี่ยนไป/)
    await undoReview(result.undo, database)
    expect(await database.cards.get(card.id)).toEqual({
      ...card,
      updatedAt: expect.any(Number),
    })
    expect(await database.undo.get(result.log.id)).toBeDefined()
    expect(await database.reviewLogs.count()).toBe(0)
  })

  it('writes nothing when scheduling throws', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const {
      cards: [card],
    } = await createNote(
      { deckId: deck.id, type: 'basic', front: 'f', back: 'b' },
      NOW,
      database,
    )
    if (!card) throw new Error('card missing')
    const failing = {
      version: 'FSRS-7' as const,
      preview: () => {
        throw new Error('nope')
      },
      review: () => {
        throw new Error('nope')
      },
      retrievability: () => 0,
    }
    await expect(
      recordReview(
        { card, rating: Rating.Good, scheduler: failing, now: NOW, durationMs: 1 },
        database,
      ),
    ).rejects.toThrow('nope')
    expect(await database.cards.get(card.id)).toEqual(card)
    expect(await database.reviewLogs.count()).toBe(0)
  })

  it('only returns logs from the current learning day', async () => {
    const deck = await createDeck({ name: 'A' }, NOW, database)
    const base = {
      cardId: 'c',
      noteId: 'n',
      deckId: deck.id,
      rating: Rating.Good,
      durationMs: 1,
      before: {
        due: 0,
        lastReview: null,
        stability: 0,
        difficulty: 0,
        state: CardState.New,
        scheduleStatus: 'new' as const,
        scheduledDays: 0,
        learningStep: 0,
      },
    }
    const dayStart = new Date('2026-03-10T04:00:00').getTime()
    await database.reviewLogs.bulkAdd([
      { ...base, id: 'old', reviewedAt: dayStart - 1 },
      { ...base, id: 'today', reviewedAt: dayStart },
      { ...base, id: 'other-deck', deckId: 'x', reviewedAt: NOW },
    ])
    const logs = await listTodayLogsByDeck(deck.id, NOW, 4, database)
    expect(logs.map((l) => l.id)).toEqual(['today'])
  })
})

async function setup() {
  const a = await createDeck({ name: 'A' }, NOW, database)
  const b = await createDeck({ name: 'B' }, NOW, database)
  const one = await createNote(
    { deckId: a.id, type: 'basic-reversed', front: 'x', back: 'y', tags: ['old'] },
    NOW,
    database,
  )
  const two = await createNote(
    { deckId: a.id, type: 'basic', front: 'p', back: 'q' },
    NOW,
    database,
  )
  return { a, b, one, two }
}

describe('bulk changes from the card browser', () => {
  it('suspends and unsuspends cards, counting only real changes', async () => {
    const { one } = await setup()
    const ids = one.cards.map((card) => card.id)
    expect(await setCardsSuspended([ids[0]!], true, NOW, database)).toBe(1)
    expect(await setCardsSuspended(ids, true, NOW, database)).toBe(1)
    const cards = await database.cards.bulkGet(ids)
    expect(cards.map((card) => card?.suspended)).toEqual([true, true])
    expect(await setCardsSuspended(ids, false, NOW + 1, database)).toBe(2)
    expect((await database.cards.get(ids[0]!))?.updatedAt).toBe(NOW + 1)
  })

  it('moves notes with all their cards to another deck', async () => {
    const { a, b, one, two } = await setup()
    expect(await moveNotes([one.note.id], b.id, NOW + 1, database)).toBe(1)
    expect((await listNotesByDeck(b.id, database)).map((n) => n.id)).toEqual([
      one.note.id,
    ])
    expect(await listCardsByDeck(b.id, database)).toHaveLength(2)
    expect((await listCardsByDeck(a.id, database)).map((c) => c.noteId)).toEqual([
      two.note.id,
    ])
    // Already there: nothing to do.
    expect(await moveNotes([one.note.id], b.id, NOW + 2, database)).toBe(0)
  })

  it('refuses to move notes to a deleted deck', async () => {
    const { b, one } = await setup()
    await deleteDeck(b.id, NOW, database)
    await expect(moveNotes([one.note.id], b.id, NOW, database)).rejects.toThrow(
      'ไม่พบสำรับปลายทาง',
    )
  })

  it('adds and removes tags, ignoring case and duplicates', async () => {
    const { one, two } = await setup()
    const ids = [one.note.id, two.note.id]
    expect(await addTagsToNotes(ids, ['OLD', 'new'], NOW, database)).toBe(2)
    expect((await database.notes.get(one.note.id))?.tags).toEqual(['old', 'new'])
    expect((await database.notes.get(two.note.id))?.tags).toEqual(['OLD', 'new'])
    expect(await addTagsToNotes(ids, ['new'], NOW, database)).toBe(0)
    expect(await removeTagsFromNotes(ids, ['Old'], NOW, database)).toBe(2)
    expect((await database.notes.get(two.note.id))?.tags).toEqual(['new'])
  })

  it('parses typed tags', () => {
    expect(parseTags(' verb, n5  Verb,,x ')).toEqual(['verb', 'n5', 'x'])
    expect(parseTags('  ')).toEqual([])
  })

  it('deletes notes and restores exactly that batch', async () => {
    const { a, one, two } = await setup()
    // A card removed earlier keeps its own deletedAt and must stay deleted.
    await updateNote(one.note.id, { type: 'basic' }, NOW + 1, database)
    expect(await deleteNotes([one.note.id, two.note.id], NOW + 2, database)).toBe(2)
    expect(await listNotesByDeck(a.id, database)).toEqual([])
    expect(await listCardsByDeck(a.id, database)).toEqual([])

    expect(
      await restoreNotes([one.note.id, two.note.id], NOW + 2, NOW + 3, database),
    ).toBe(2)
    expect(await listNotesByDeck(a.id, database)).toHaveLength(2)
    const cards = await listCardsByDeck(a.id, database)
    expect(cards.map((c) => [c.noteId, c.ordinal]).toSorted()).toEqual(
      [
        [one.note.id, 0],
        [two.note.id, 0],
      ].toSorted(),
    )
    // Restoring a batch that no longer matches does nothing.
    expect(await restoreNotes([one.note.id], NOW + 2, NOW + 4, database)).toBe(0)
  })
})

describe('deck options', () => {
  const options = {
    newPerDay: 5,
    reviewsPerDay: 50,
    desiredRetention: 0.85,
    learningSteps: ['2m' as const],
    relearningSteps: [],
    maximumInterval: 365,
    allowModelOverride: false,
  }

  it('gives a deck on the default settings its own copy', async () => {
    const a = await createDeck({ name: 'A' }, NOW, database)
    const b = await createDeck({ name: 'B' }, NOW, database)
    const saved = await saveDeckOptions(a.id, options, NOW + 1, database)
    expect(saved.id).not.toBe(DEFAULT_CONFIG_ID)
    expect(saved).toMatchObject({ ...options, name: 'A', fsrsVersion: 'FSRS-7' })
    expect((await getDeck(a.id, database))?.configId).toBe(saved.id)
    expect((await getDeck(b.id, database))?.configId).toBe(DEFAULT_CONFIG_ID)
    expect((await readDeckConfig(DEFAULT_CONFIG_ID, database)).newPerDay).toBe(
      DEFAULT_DECK_CONFIG.newPerDay,
    )

    // Saving again updates that copy in place.
    const again = await saveDeckOptions(
      a.id,
      { ...options, newPerDay: 7 },
      NOW + 2,
      database,
    )
    expect(again.id).toBe(saved.id)
    expect(await database.deckConfigs.count()).toBe(2)
  })

  it('rejects out-of-range values', async () => {
    const a = await createDeck({ name: 'A' }, NOW, database)
    await expect(
      saveDeckOptions(a.id, { ...options, desiredRetention: 0.99 }, NOW, database),
    ).rejects.toThrow('เป้าหมายการจำ')
    await expect(
      saveDeckOptions(a.id, { ...options, newPerDay: 1.5 }, NOW, database),
    ).rejects.toThrow('การ์ดใหม่ต่อวัน')
  })

  it('resets a deck to the default settings and drops its copy', async () => {
    const a = await createDeck({ name: 'A' }, NOW, database)
    const saved = await saveDeckOptions(a.id, options, NOW, database)
    const reset = await resetDeckOptions(a.id, NOW + 1, database)
    expect(reset.id).toBe(DEFAULT_CONFIG_ID)
    expect((await getDeck(a.id, database))?.configId).toBe(DEFAULT_CONFIG_ID)
    expect(await database.deckConfigs.get(saved.id)).toBeUndefined()
  })
})

describe('deck hierarchy', () => {
  it('creates missing parent decks and refuses duplicate names', async () => {
    const child = await createDeck({ name: 'ภาษา :: ญี่ปุ่น' }, NOW, database)
    expect(child.name).toBe('ภาษา::ญี่ปุ่น')
    expect((await listDecks(database)).map((d) => d.name).toSorted()).toEqual(
      ['ภาษา', 'ภาษา::ญี่ปุ่น'].toSorted(),
    )
    await expect(createDeck({ name: 'ภาษา' }, NOW, database)).rejects.toThrow(
      'มีสำรับชื่อนี้แล้ว',
    )
    await expect(createDeck({ name: 'ภาษา::ญี่ปุ่น' }, NOW, database)).rejects.toThrow(
      'มีสำรับชื่อนี้แล้ว',
    )
  })

  it('gives a repeated starter deck a free name', async () => {
    const input = { name: 'Kanji', notes: [] }
    await createDeckWithNotes(input, NOW, database)
    const second = await createDeckWithNotes(input, NOW, database)
    const third = await createDeckWithNotes(input, NOW, database)
    expect([second.deck.name, third.deck.name]).toEqual(['Kanji (2)', 'Kanji (3)'])
  })

  it('renames a parent together with the decks inside it', async () => {
    const japanese = await createDeck({ name: 'ภาษา::ญี่ปุ่น::คันจิ' }, NOW, database)
    const parent = (await listDecks(database)).find((d) => d.name === 'ภาษา')!
    await updateDeck(parent.id, { name: 'Languages' }, NOW + 1, database)
    expect((await listDecks(database)).map((d) => d.name).toSorted()).toEqual(
      ['Languages', 'Languages::ญี่ปุ่น', 'Languages::ญี่ปุ่น::คันจิ'].toSorted(),
    )
    expect((await getDeck(japanese.id, database))?.name).toBe('Languages::ญี่ปุ่น::คันจิ')
  })

  it('moves a deck under a new parent and refuses moving it into itself', async () => {
    const deck = await createDeck({ name: 'ญี่ปุ่น' }, NOW, database)
    await createDeck({ name: 'ญี่ปุ่น::คันจิ' }, NOW, database)
    await updateDeck(deck.id, { name: 'ภาษา::ญี่ปุ่น' }, NOW + 1, database)
    expect((await listDecks(database)).map((d) => d.name).toSorted()).toEqual(
      ['ภาษา', 'ภาษา::ญี่ปุ่น', 'ภาษา::ญี่ปุ่น::คันจิ'].toSorted(),
    )
    await expect(
      updateDeck(deck.id, { name: 'ภาษา::ญี่ปุ่น::คันจิ::x' }, NOW, database),
    ).rejects.toThrow('ย้ายสำรับไปไว้ในสำรับย่อยของตัวเองไม่ได้')
    await expect(updateDeck(deck.id, { name: 'ภาษา' }, NOW, database)).rejects.toThrow(
      'มีสำรับชื่อนี้แล้ว',
    )
  })

  it('deletes a parent with the decks inside it, and restores them together', async () => {
    const child = await createDeck({ name: 'A::B' }, NOW, database)
    const other = await createDeck({ name: 'AB' }, NOW, database)
    const parent = (await listDecks(database)).find((d) => d.name === 'A')!
    await createNote(
      { deckId: child.id, type: 'basic', front: 'x', back: 'y' },
      NOW,
      database,
    )

    await deleteDeck(parent.id, NOW + 1, database)
    expect((await listDecks(database)).map((d) => d.id)).toEqual([other.id])
    expect(await listCardsByDeck(child.id, database)).toEqual([])

    expect(await restoreDeck(parent.id, NOW + 1, NOW + 2, database)).toBe(true)
    expect((await listDecks(database)).map((d) => d.name).toSorted()).toEqual(
      ['A', 'A::B', 'AB'].toSorted(),
    )
    expect(await listCardsByDeck(child.id, database)).toHaveLength(1)
  })
})
