import { Blob as NodeBlob } from 'node:buffer'
import { zipSync } from 'fflate'
import { EbbflowDB } from '@/db/db'
import { listDecks } from '@/db/repositories'
import { CardState } from '@/db/types'
import { ANKI_CONFIG_ID, MAX_SOUND_BYTES, readAnkiPackage } from '@/lib/import/apkg'
import { writeBundle } from '@/lib/import/collection'
import {
  BASIC,
  CLOZE,
  type Fixture,
  type FixtureModel,
  legacyPackage,
  modernPackage,
  REVERSED,
  sqlJsForTests,
  VOCAB,
} from './anki-fixtures'

const NOW = new Date('2026-03-10T12:00:00').getTime()
const DAY = 86_400_000
/** Collection created 1 Jan 2026, 04:00 local; review due values count days from here. */
const CRT = new Date('2026-01-01T04:00:00').getTime() / 1000
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])

// jsdom's Blob does not survive fake-indexeddb's copy; Node's does (see media.test.tsx).
beforeAll(() => vi.stubGlobal('Blob', NodeBlob))
afterAll(() => vi.unstubAllGlobals())

async function read(
  fixture: Fixture,
  pack = legacyPackage,
  fileName = 'คำศัพท์.apkg',
  now = NOW,
) {
  return readAnkiPackage(await pack(fixture), await sqlJsForTests(), { fileName, now })
}

const notesFixture: Fixture = {
  crt: CRT,
  models: [BASIC, REVERSED, CLOZE, VOCAB],
  decks: [
    { id: 1, name: 'Default' },
    { id: 2, name: 'ภาษา::ญี่ปุ่น' },
  ],
  notes: [
    {
      id: 1_700_000_000_001,
      guid: 'cat',
      mid: BASIC.id,
      fields: ['猫 <img src="neko 1.png">', 'แมว [sound:neko.mp3]'],
      tags: ' สัตว์ ญี่ปุ่น ',
    },
    { id: 1_700_000_000_002, guid: 'dog', mid: REVERSED.id, fields: ['犬', 'สุนัข'] },
    {
      id: 1_700_000_000_003,
      guid: 'tokyo',
      mid: CLOZE.id,
      fields: ['{{c1::東京}} และ {{c2::大阪}}', 'เมือง'],
    },
    {
      id: 1_700_000_000_004,
      guid: 'word',
      mid: VOCAB.id,
      fields: ['食べる', 'たべる', 'กิน'],
    },
    { id: 1_700_000_000_005, guid: 'empty', mid: BASIC.id, fields: ['', 'ไม่มีด้านหน้า'] },
    { id: 1_700_000_000_006, guid: 'default', mid: BASIC.id, fields: ['a', 'b'] },
  ],
  cards: [
    { id: 11, nid: 1_700_000_000_001, did: 2, ord: 0, due: 3 },
    { id: 21, nid: 1_700_000_000_002, did: 2, ord: 0, due: 2 },
    { id: 22, nid: 1_700_000_000_002, did: 2, ord: 1, due: 2 },
    { id: 31, nid: 1_700_000_000_003, did: 2, ord: 0, due: 1 },
    { id: 32, nid: 1_700_000_000_003, did: 2, ord: 1, due: 1 },
    { id: 41, nid: 1_700_000_000_004, did: 2, ord: 0, due: 4 },
    { id: 42, nid: 1_700_000_000_004, did: 2, ord: 1, due: 4 },
    { id: 51, nid: 1_700_000_000_005, did: 2, ord: 0, due: 5 },
    { id: 61, nid: 1_700_000_000_006, did: 1, ord: 0, due: 6 },
  ],
  media: [
    { name: 'neko 1.png', bytes: PNG },
    { name: 'neko.mp3', bytes: new Uint8Array([9, 9, 9]) },
  ],
}

describe.each([
  ['an older package', legacyPackage],
  ['a current package', modernPackage],
])('reading %s', (_, pack) => {
  it('maps note types, decks, tags and images', async () => {
    const { bundle, summary } = await read(notesFixture, pack)

    expect(summary.deckNames).toEqual(['คำศัพท์', 'ภาษา::ญี่ปุ่น'])
    expect(summary).toMatchObject({
      notes: 5,
      cards: 7,
      images: 1,
      sounds: 1,
      skippedNotes: 1,
      missingSounds: 0,
      scheduledCards: 0,
    })
    const note = (guid: string) => bundle.notes.find((n) => n.id === `anki-${guid}`)!
    const image = bundle.media.find((item) => item.mime === 'image/png')
    const sound = bundle.media.find((item) => item.mime === 'audio/mpeg')
    expect(image!.name).toMatch(/^[0-9a-f]{32}\.png$/)
    expect(sound!.name).toMatch(/^[0-9a-f]{32}\.mp3$/)
    expect(note('cat').fields).toEqual({
      Front: `猫 <img src="${image!.name}">`,
      Back: `แมว [sound:${sound!.name}]`,
    })
    expect(note('cat').tags).toEqual(['สัตว์', 'ญี่ปุ่น'])
    expect(note('dog').type).toBe('basic-reversed')
    expect(note('tokyo')).toMatchObject({
      type: 'cloze',
      fields: { Text: '{{c1::東京}} และ {{c2::大阪}}', Extra: 'เมือง' },
    })
    // Other note types: the first field is the front, the rest the back; one card.
    expect(note('word')).toMatchObject({
      type: 'basic',
      fields: { Front: '食べる', Back: 'たべる<br><br>กิน' },
    })
    expect(bundle.cards.filter((c) => c.noteId === 'anki-word')).toHaveLength(1)
    expect(
      bundle.cards.filter((c) => c.noteId === 'anki-tokyo').map((c) => c.ordinal),
    ).toEqual([1, 2])
    // Anki's "Default" deck takes the file's name.
    const fileDeck = bundle.decks.find((d) => d.name === 'คำศัพท์')!
    expect(note('default').deckId).toBe(fileDeck.id)
  })

  it("keeps Anki's order for new cards", async () => {
    const { bundle } = await read(notesFixture, pack)
    const order = bundle.cards
      .toSorted((a, b) => a.createdAt - b.createdAt)
      .map((card) => `${card.noteId}:${card.ordinal}`)
    expect(order).toEqual([
      'anki-tokyo:1',
      'anki-tokyo:2',
      'anki-dog:0',
      'anki-dog:1',
      'anki-cat:0',
      'anki-word:0',
      'anki-default:0',
    ])
    expect(bundle.cards.every((card) => card.state === CardState.New)).toBe(true)
  })
})

const reviewedFixture: Fixture = {
  crt: CRT,
  models: [BASIC],
  decks: [{ id: 2, name: 'เรียน' }],
  notes: [
    { id: 1_700_000_000_001, guid: 'a', mid: BASIC.id, fields: ['a', '1'] },
    { id: 1_700_000_000_002, guid: 'b', mid: BASIC.id, fields: ['b', '2'] },
  ],
  cards: [
    // Due on day 70 of the collection, a 10-day interval, 3 answers so far.
    {
      id: 11,
      nid: 1_700_000_000_001,
      did: 2,
      ord: 0,
      type: 2,
      queue: 2,
      due: 70,
      ivl: 10,
      factor: 2500,
      reps: 3,
    },
    {
      id: 12,
      nid: 1_700_000_000_002,
      did: 2,
      ord: 0,
      type: 2,
      queue: -1,
      due: 68,
      ivl: 5,
      factor: 2300,
      reps: 2,
      lapses: 1,
    },
  ],
  revlog: [
    { id: NOW - 30 * DAY, cid: 11, ease: 3, type: 0, time: 4000 },
    { id: NOW - 29 * DAY, cid: 11, ease: 3, type: 1 },
    { id: NOW - 20 * DAY, cid: 11, ease: 3, type: 1 },
    { id: NOW - 40 * DAY, cid: 12, ease: 3, type: 0 },
    { id: NOW - 30 * DAY + 1, cid: 12, ease: 1, type: 1 },
    { id: NOW - 29 * DAY + 1, cid: 12, ease: 3, type: 2 },
  ],
}

describe('review progress', () => {
  const reviewed = reviewedFixture

  it('replays full histories with FSRS-7 and keeps the review logs', async () => {
    const { bundle, summary } = await read(reviewed)
    expect(summary).toMatchObject({
      fsrsVersion: 'FSRS-7',
      reviews: 6,
      scheduledCards: 2,
      estimatedCards: 0,
    })
    expect(bundle.deckConfigs).toEqual([])

    const card = bundle.cards.find((c) => c.noteId === 'anki-a')!
    expect(card).toMatchObject({
      state: CardState.Review,
      scheduleStatus: 'review',
      due: (CRT + 70 * 86_400) * 1000,
      reps: 3,
      lastReview: NOW - 20 * DAY,
      scheduledDays: 10,
    })
    expect(card.stability).toBeGreaterThan(1)
    expect(card.stabilityFast).toBeDefined()

    const logs = bundle.reviewLogs.filter((log) => log.cardId === card.id)
    expect(logs.map((log) => log.reviewedAt)).toEqual([
      NOW - 30 * DAY,
      NOW - 29 * DAY,
      NOW - 20 * DAY,
    ])
    expect(logs[0]).toMatchObject({
      id: 'anki-a-0-' + (NOW - 30 * DAY),
      rating: 3,
      durationMs: 4000,
    })
    expect(logs[0]!.before.state).toBe(CardState.New)

    const paused = bundle.cards.find((c) => c.noteId === 'anki-b')!
    expect(paused).toMatchObject({ suspended: true, lapses: 1 })
  })

  it('uses FSRS-6 settings and estimates memory when history is missing', async () => {
    const { bundle, summary } = await read({
      ...reviewed,
      revlog: [],
      cards: [
        reviewed.cards[0]!,
        { ...reviewed.cards[1]!, data: '{"s":12.5,"d":6.2,"dr":0.9}' },
      ],
    })
    expect(summary).toMatchObject({
      fsrsVersion: 'FSRS-6',
      reviews: 0,
      estimatedCards: 1,
    })
    expect(bundle.deckConfigs).toEqual([
      expect.objectContaining({ name: 'นำเข้าจาก Anki', fsrsVersion: 'FSRS-6' }),
    ])
    expect(bundle.decks[0]!.configId).toBe(bundle.deckConfigs[0]!.id)
    const estimated = bundle.cards.find((c) => c.noteId === 'anki-a')!
    expect(estimated.stability).toBe(10)
    expect(estimated.lastReview).toBe((CRT + 60 * 86_400) * 1000)
    const fromAnki = bundle.cards.find((c) => c.noteId === 'anki-b')!
    expect(fromAnki).toMatchObject({ stability: 12.5, difficulty: 6.2 })
  })
})

describe('other note types', () => {
  it('preserves custom reverse cards with filtered fields and their original ordinals', async () => {
    for (const pack of [legacyPackage, modernPackage]) {
      const { bundle } = await read(
        {
          crt: CRT,
          decks: [{ id: 2, name: 'Vocabulary' }],
          models: [
            {
              ...REVERSED,
              fields: ['ID', 'Meaning', 'Word'],
              templates: ['{{text:Word}}', '{{#Meaning}}{{ Meaning }}{{/Meaning}}'],
              answers: ['{{Meaning}}', '{{Word}}'],
            },
          ],
          notes: [
            { id: 1, guid: 'custom', mid: REVERSED.id, fields: ['42', 'cat', '猫'] },
          ],
          cards: [
            { id: 1, nid: 1, did: 2, ord: 0 },
            { id: 2, nid: 1, did: 2, ord: 1, queue: -1 },
          ],
        },
        pack,
      )
      expect(bundle.notes[0]).toMatchObject({
        type: 'basic-reversed',
        fields: { Front: '猫', Back: 'cat' },
      })
      expect(bundle.cards.map((c) => [c.ordinal, c.suspended])).toEqual([
        [0, false],
        [1, true],
      ])
    }
  })
  const SENTENCE: FixtureModel = {
    id: 104,
    name: 'Sentence vocabulary',
    fields: ['Word', 'Sentence', 'Audio', 'Meaning', 'Extra', 'Source'],
    templates: ['<div>{{Sentence}}</div>{{Meaning}}{{Audio}} {{type:Word}}'],
    answers: ['{{FrontSide}}<hr id=answer>{{#Extra}}<i>{{hint:Extra}}</i>{{/Extra}}'],
  }
  const OCCLUSION: FixtureModel = {
    id: 105,
    name: 'Image Occlusion',
    cloze: true,
    fields: ['Occlusion', 'Image'],
    templates: ['{{cloze:Occlusion}}<div id="image-occlusion-container">{{Image}}</div>'],
  }

  it('puts on each side what the card template shows there', async () => {
    for (const pack of [legacyPackage, modernPackage]) {
      const { bundle, summary } = await read(
        {
          crt: CRT,
          models: [SENTENCE, OCCLUSION],
          decks: [{ id: 2, name: 'ประโยค' }],
          notes: [
            {
              id: 1_700_000_000_001,
              guid: 's',
              mid: SENTENCE.id,
              fields: [
                '어디',
                '은행이 ____에 있어요?',
                '[sound:a.mp3]',
                'ที่ไหน',
                '',
                'หนังสือ',
              ],
            },
            {
              id: 1_700_000_000_002,
              guid: 'o',
              mid: OCCLUSION.id,
              fields: ['{{c1::image-occlusion:rect:left=.1}}', '<img src="x.png">'],
            },
          ],
          cards: [
            { id: 11, nid: 1_700_000_000_001, did: 2, ord: 0 },
            { id: 12, nid: 1_700_000_000_002, did: 2, ord: 0 },
          ],
        },
        pack,
      )
      expect(bundle.notes).toHaveLength(1)
      // The typed answer goes on the back; a field no card shows is left out.
      expect(bundle.notes[0]!.fields).toEqual({
        Front: '은행이 ____에 있어요?<br><br>ที่ไหน',
        Back: '어디',
      })
      expect(summary).toMatchObject({ skippedNotes: 1, missingSounds: 1 })
    }
  })
})

describe('images', () => {
  it('keeps only the images notes show, whatever their names', async () => {
    for (const pack of [legacyPackage, modernPackage]) {
      const { bundle, summary } = await read(
        {
          crt: CRT,
          models: [BASIC],
          decks: [{ id: 2, name: 'รูป' }],
          notes: [
            {
              id: 1_700_000_000_001,
              guid: 'p',
              mid: BASIC.id,
              fields: ['<img src="100%.png">', '<img src="my%20map.png">'],
            },
          ],
          cards: [{ id: 11, nid: 1_700_000_000_001, did: 2, ord: 0 }],
          media: [
            { name: '100%.png', bytes: PNG },
            { name: 'my map.png', bytes: new Uint8Array([...PNG, 9]) },
            { name: 'unused.png', bytes: new Uint8Array([...PNG, 8]) },
            { name: 'voice.mp3', bytes: new Uint8Array([1, 2, 3]) },
          ],
        },
        pack,
      )
      expect(summary.images).toBe(2)
      expect(bundle.media).toHaveLength(2)
      const note = bundle.notes[0]!
      for (const field of [note.fields.Front!, note.fields.Back!]) {
        expect(field).toMatch(/^<img src="[0-9a-f]{32}\.png">$/)
      }
    }
  })
})

describe('sounds', () => {
  it('keeps the sounds notes play and drops the ones it cannot keep', async () => {
    for (const pack of [legacyPackage, modernPackage]) {
      const { bundle, summary } = await read(
        {
          crt: CRT,
          models: [BASIC],
          decks: [{ id: 2, name: 'เสียง' }],
          notes: [
            {
              id: 1_700_000_000_001,
              guid: 'only-sound',
              mid: BASIC.id,
              fields: ['[sound:hello &amp; bye.ogg]', 'สวัสดี'],
            },
            {
              id: 1_700_000_000_002,
              guid: 'lost',
              mid: BASIC.id,
              fields: ['a [sound:gone.mp3][sound:big.mp3][sound:notes.txt]', 'b'],
            },
          ],
          cards: [
            { id: 11, nid: 1_700_000_000_001, did: 2, ord: 0 },
            { id: 12, nid: 1_700_000_000_002, did: 2, ord: 0 },
          ],
          media: [
            { name: 'hello & bye.ogg', bytes: new Uint8Array([1, 2, 3]) },
            { name: 'big.mp3', bytes: new Uint8Array(MAX_SOUND_BYTES + 1) },
            { name: 'notes.txt', bytes: new Uint8Array([4]) },
            { name: 'unused.mp3', bytes: new Uint8Array([5]) },
          ],
        },
        pack,
      )
      expect(summary).toMatchObject({ notes: 2, sounds: 1, missingSounds: 1 })
      expect(bundle.media).toHaveLength(1)
      const [sound] = bundle.media
      expect(sound!.mime).toBe('audio/ogg')
      const front = (guid: string) =>
        bundle.notes.find((n) => n.id === `anki-${guid}`)!.fields.Front
      // A front with only a sound is still a card.
      expect(front('only-sound')).toBe(`[sound:${sound!.name}]`)
      expect(front('lost')).toBe('a ')
    }
  })
})

describe('bad files', () => {
  it('explains a file that is not an Anki package', async () => {
    const sql = await sqlJsForTests()
    await expect(readAnkiPackage(new Uint8Array([1, 2, 3]), sql)).rejects.toThrow(
      'ไม่ใช่สำรับของ Anki',
    )
    await expect(
      readAnkiPackage(zipSync({ 'readme.txt': new Uint8Array([65]) }), sql),
    ).rejects.toThrow('ไม่ใช่สำรับของ Anki')
  })
})

describe('adding the package to the collection', () => {
  it('stores everything once, however often the same package is imported', async () => {
    const database = new EbbflowDB(`apkg-${crypto.randomUUID()}`)
    const { bundle } = await read(notesFixture, modernPackage)
    const first = await writeBundle(bundle, NOW, database)
    expect(first.notes.added).toBe(5)
    expect(first.media).toBe(2)
    expect((await listDecks(database)).map((d) => d.name).toSorted()).toEqual([
      'คำศัพท์',
      'ภาษา',
      'ภาษา::ญี่ปุ่น',
    ])

    const again = await writeBundle(
      (await read(notesFixture, modernPackage)).bundle,
      NOW,
      database,
    )
    expect(again.notes).toEqual({ added: 0, updated: 0, unchanged: 5 })
    expect(again.cards.added).toBe(0)
    expect(await database.notes.count()).toBe(5)
    expect(await database.media.count()).toBe(2)
  })

  it('shares one settings preset and keeps its changes when imported again later', async () => {
    const database = new EbbflowDB(`apkg-${crypto.randomUUID()}`)
    // No modification times (mod 0) and no history: the preset and fallback times are used.
    const undated: Fixture = {
      ...reviewedFixture,
      revlog: [],
      notes: reviewedFixture.notes.map((note) => ({ ...note, mod: 0 })),
      cards: reviewedFixture.cards.map((card) => ({ ...card, mod: 0 })),
    }
    await writeBundle((await read(undated)).bundle, NOW, database)
    await database.deckConfigs.update(ANKI_CONFIG_ID, {
      desiredRetention: 0.85,
      updatedAt: NOW + 1,
    })

    const later = NOW + 7 * DAY
    const again = await writeBundle(
      (await read(undated, legacyPackage, 'คำศัพท์.apkg', later)).bundle,
      later,
      database,
    )
    expect(again.notes).toEqual({ added: 0, updated: 0, unchanged: 2 })
    expect(again.cards).toEqual({ added: 0, updated: 0, unchanged: 2 })
    const presets = await database.deckConfigs.toArray()
    expect(presets.filter((c) => c.name === 'นำเข้าจาก Anki')).toEqual([
      expect.objectContaining({ id: ANKI_CONFIG_ID, desiredRetention: 0.85 }),
    ])
  })
})
