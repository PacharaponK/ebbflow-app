import { Blob as NodeBlob } from 'node:buffer'
import { EbbflowDB } from '@/db/db'
import {
  createDeck,
  createNote,
  deleteNote,
  listDecks,
  recordReview,
} from '@/db/repositories'
import { Rating } from '@/db/types'
import { buildBackupPayload } from '@/lib/backup'
import { parseBackupFile } from '@/lib/import/backup-file'
import {
  replaceCollection,
  snapshotCollection,
  writeBundle,
} from '@/lib/import/collection'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'

const NOW = new Date('2026-03-10T12:00:00').getTime()

// jsdom's Blob does not survive fake-indexeddb's copy; Node's does (see media.test.tsx).
beforeAll(() => vi.stubGlobal('Blob', NodeBlob))
afterAll(() => vi.unstubAllGlobals())
let source: EbbflowDB
let target: EbbflowDB

beforeEach(() => {
  source = new EbbflowDB(`restore-src-${crypto.randomUUID()}`)
  target = new EbbflowDB(`restore-dst-${crypto.randomUUID()}`)
})

/** A small collection: a parent deck, a child deck with two notes, one review and an image. */
async function fillSource() {
  const parent = await createDeck({ name: 'ภาษา' }, NOW, source)
  const child = await createDeck({ name: 'ภาษา::ญี่ปุ่น' }, NOW, source)
  const { cards } = await createNote(
    {
      deckId: child.id,
      type: 'basic',
      front: '<p>猫</p>',
      back: '<p>แมว</p>',
      tags: ['สัตว์'],
    },
    NOW,
    source,
  )
  await createNote(
    { deckId: child.id, type: 'cloze', text: '<p>{{c1::東京}} คือเมืองหลวง</p>' },
    NOW + 1,
    source,
  )
  const scheduler = await createScheduler({ ...DEFAULT_DECK_CONFIG })
  await recordReview(
    {
      card: cards[0]!,
      rating: Rating.Good,
      scheduler,
      now: NOW + 60_000,
      durationMs: 4000,
    },
    source,
  )
  await source.media.put({
    id: 'a.png',
    name: 'a.png',
    blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    mime: 'image/png',
  })
  await createNote(
    {
      deckId: parent.id,
      type: 'basic',
      front: '<p><img src="a.png"></p>',
      back: '<p>รูป</p>',
    },
    NOW + 2,
    source,
  )
  return { parent, child }
}

async function backupText(database: EbbflowDB) {
  return JSON.stringify(await buildBackupPayload(database))
}

describe('reading a backup file', () => {
  it('reads a current backup with every record and image', async () => {
    await fillSource()
    const file = parseBackupFile(await backupText(source))
    expect(file.version).toBe(3)
    expect(file.bundle.decks).toHaveLength(2)
    expect(file.bundle.notes).toHaveLength(3)
    expect(file.bundle.cards).toHaveLength(3)
    expect(file.bundle.reviewLogs).toHaveLength(1)
    expect(file.bundle.media).toEqual([
      expect.objectContaining({ name: 'a.png', mime: 'image/png' }),
    ])
    expect(await file.bundle.media[0]!.blob.arrayBuffer()).toEqual(
      new Uint8Array([1, 2, 3]).buffer,
    )
  })

  it('turns the plain text of a version 1 backup into HTML', () => {
    const file = parseBackupFile(
      JSON.stringify({
        version: 1,
        exportedAt: '2026-01-01T00:00:00.000Z',
        decks: [
          { id: 'd', name: 'เก่า', configId: 'default', createdAt: 1, updatedAt: 1 },
        ],
        deckConfigs: [],
        notes: [
          {
            id: 'n',
            deckId: 'd',
            type: 'basic',
            fields: { Front: 'a < b', Back: 'line 1\nline 2' },
            tags: [],
            createdAt: 1,
            updatedAt: 1,
          },
        ],
        cards: [],
        reviewLogs: [],
      }),
    )
    expect(file.bundle.notes[0]!.fields).toEqual({
      Front: '<p>a &lt; b</p>',
      Back: '<p>line 1</p><p>line 2</p>',
    })
  })

  it('refuses files that are not Ebbflow backups or are damaged', () => {
    expect(() => parseBackupFile('not json')).toThrow('ไม่ใช่ไฟล์สำรองข้อมูลของ Ebbflow')
    expect(() => parseBackupFile('{"hello":1}')).toThrow('ไม่ใช่ไฟล์สำรองข้อมูลของ Ebbflow')
    expect(() =>
      parseBackupFile(JSON.stringify({ version: 9, decks: [], cards: [] })),
    ).toThrow('รุ่นที่ใหม่กว่า')
    expect(() =>
      parseBackupFile(
        JSON.stringify({ version: 3, decks: [{ id: 'd' }], cards: [], notes: [] }),
      ),
    ).toThrow('ไฟล์สำรองข้อมูลเสียหาย (สำรับ รายการที่ 1)')
    expect(() =>
      parseBackupFile(
        JSON.stringify({
          version: 3,
          decks: [],
          cards: [],
          media: [{ name: '../evil.png', mime: 'image/png', data: '' }],
        }),
      ),
    ).toThrow('รูปภาพ รายการที่ 1')
  })
})

describe('restoring', () => {
  it('puts a whole collection into an empty one unchanged', async () => {
    await fillSource()
    const file = parseBackupFile(await backupText(source))
    const result = await writeBundle(file.bundle, NOW, target)

    expect(result.decks.added).toBe(2)
    expect(result.notes.added).toBe(3)
    expect(result.cards.added).toBe(3)
    expect(result.reviewLogs).toBe(1)
    expect(result.media).toBe(1)
    expect(await buildBackupPayload(target)).toEqual({
      ...(await buildBackupPayload(source)),
      exportedAt: expect.any(String),
    })
  })

  it('changes nothing when the same backup is restored twice', async () => {
    await fillSource()
    const file = parseBackupFile(await backupText(source))
    await writeBundle(file.bundle, NOW, target)
    const again = await writeBundle(file.bundle, NOW, target)
    expect(again.notes).toEqual({ added: 0, updated: 0, unchanged: 3 })
    expect(again.cards).toEqual({ added: 0, updated: 0, unchanged: 3 })
    expect(again.reviewLogs).toBe(0)
    expect(await target.notes.count()).toBe(3)
  })

  it('keeps progress made after the backup when merging', async () => {
    await fillSource()
    const file = parseBackupFile(await backupText(source))
    await writeBundle(file.bundle, NOW, target)

    const card = (await target.cards.toArray()).find((c) => c.reps === 0)!
    const scheduler = await createScheduler({ ...DEFAULT_DECK_CONFIG })
    await recordReview(
      {
        card: card,
        rating: Rating.Easy,
        scheduler,
        now: NOW + 3_600_000,
        durationMs: 2000,
      },
      target,
    )

    const result = await writeBundle(file.bundle, NOW, target)
    expect(result.cards.updated).toBe(0)
    expect((await target.cards.get(card.id))!.reps).toBe(1)
    expect(await target.reviewLogs.count()).toBe(2)
  })

  it('adds a backed-up deck into an existing deck with the same name', async () => {
    await fillSource()
    const file = parseBackupFile(await backupText(source))
    const mine = await createDeck({ name: 'ภาษา' }, NOW, target)

    const result = await writeBundle(file.bundle, NOW, target)
    const decks = await listDecks(target)
    expect(decks.map((d) => d.name).toSorted()).toEqual(['ภาษา', 'ภาษา::ญี่ปุ่น'])
    expect(result.deckIds.get(file.bundle.decks.find((d) => d.name === 'ภาษา')!.id)).toBe(
      mine.id,
    )
    const imageNote = (await target.notes.toArray()).find((n) =>
      n.fields.Front?.includes('img'),
    )!
    expect(imageNote.deckId).toBe(mine.id)
    const card = await target.cards.where('noteId').equals(imageNote.id).first()
    expect(card!.deckId).toBe(mine.id)
  })

  it('cleans unsafe HTML from restored notes', async () => {
    const file = parseBackupFile(
      JSON.stringify({
        version: 3,
        decks: [{ id: 'd', name: 'x', configId: 'default', createdAt: 1, updatedAt: 1 }],
        notes: [
          {
            id: 'n',
            deckId: 'd',
            type: 'basic',
            fields: {
              Front: '<p onclick="steal()">hi<script>bad()</script></p>',
              Back: 'ok',
            },
            tags: [],
            createdAt: 1,
            updatedAt: 1,
          },
        ],
        cards: [],
      }),
    )
    await writeBundle(file.bundle, NOW, target)
    expect((await target.notes.get('n'))!.fields.Front).toBe('<p>hi</p>')
  })

  it('replaces everything, and the snapshot taken first puts it all back', async () => {
    await fillSource()
    const file = parseBackupFile(await backupText(source))
    const old = await createDeck({ name: 'ของเดิม' }, NOW, target)
    const { note } = await createNote(
      { deckId: old.id, type: 'basic', front: 'a', back: 'b' },
      NOW,
      target,
    )
    await deleteNote(note.id, NOW, target)

    const before = await snapshotCollection(target)
    await replaceCollection(file.bundle, NOW, target)
    expect((await listDecks(target)).map((d) => d.name).toSorted()).toEqual([
      'ภาษา',
      'ภาษา::ญี่ปุ่น',
    ])

    await replaceCollection(before, NOW, target)
    expect(await snapshotCollection(target)).toEqual(before)
  })
})
