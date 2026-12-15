import { Dexie } from 'dexie'
import { EbbflowDB } from '@/db/db'
import { createDeck, createNote, listCardsByDeck, updateNote } from '@/db/repositories'
import { clozeNumbers, nextClozeNumber, renderCloze, revealClozes } from '@/lib/cloze'
import { sanitizeHtml } from '@/lib/html'

const NOW = new Date('2026-03-10T12:00:00').getTime()
const TOKYO = '<p>{{c1::Tokyo}} is the capital of {{c2::Japan::country}}.</p>'

describe('cloze parsing', () => {
  it('finds distinct cloze numbers in order', () => {
    expect(clozeNumbers(TOKYO)).toEqual([1, 2])
    expect(clozeNumbers('{{c3::a}} {{c1::b}} {{c3::c}}')).toEqual([1, 3])
    expect(clozeNumbers('no clozes, {{c0::zero}} or {{x1::bad}}')).toEqual([])
    expect(nextClozeNumber(TOKYO)).toBe(3)
    expect(nextClozeNumber('')).toBe(1)
  })

  it('blanks the active cloze on the front, using the hint when there is one', () => {
    expect(renderCloze(TOKYO, 1, 'front')).toBe(
      '<p><span data-cloze="blank">[...]</span> is the capital of Japan.</p>',
    )
    expect(renderCloze(TOKYO, 2, 'front')).toBe(
      '<p>Tokyo is the capital of <span data-cloze="blank">[country]</span>.</p>',
    )
  })

  it('highlights the active cloze on the back and shows the others in full', () => {
    expect(renderCloze(TOKYO, 2, 'back')).toBe(
      '<p>Tokyo is the capital of <span data-cloze="answer">Japan</span>.</p>',
    )
    expect(revealClozes(TOKYO)).toBe('<p>Tokyo is the capital of Japan.</p>')
  })

  it('keeps formatting inside a cloze and survives sanitising', () => {
    const html = renderCloze('<p>{{c1::<strong>bold</strong>}}</p>', 1, 'back')
    expect(sanitizeHtml(html)).toBe(
      '<p><span data-cloze="answer"><strong>bold</strong></span></p>',
    )
    // Other data attributes are still stripped.
    expect(sanitizeHtml('<span data-x="1" class="fixed">a</span>')).toBe('<span>a</span>')
  })
})

describe('cloze notes in the database', () => {
  let database: EbbflowDB

  beforeEach(() => {
    database = new EbbflowDB(`cloze-test-${crypto.randomUUID()}`)
  })

  afterEach(async () => {
    database.close()
    await Dexie.delete(database.name)
  })

  it('creates one card per cloze number, with ordinal n for c<n>', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    const { note, cards } = await createNote(
      { deckId: deck.id, type: 'cloze', text: TOKYO, extra: '<p></p>' },
      NOW,
      database,
    )
    expect(note.fields).toEqual({ Text: TOKYO, Extra: '' })
    expect(cards.map((card) => card.ordinal)).toEqual([1, 2])
  })

  it('rejects text with no cloze without writing anything', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    await expect(
      createNote({ deckId: deck.id, type: 'cloze', text: '<p>Tokyo</p>' }, NOW, database),
    ).rejects.toThrow('ยังไม่มีคำที่ซ่อนไว้')
    expect(await database.notes.count()).toBe(0)
  })

  it('adds and removes cards as clozes change, keeping review history', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    const { note, cards } = await createNote(
      { deckId: deck.id, type: 'cloze', text: TOKYO },
      NOW,
      database,
    )
    const [c1, c2] = cards

    const dropped = await updateNote(
      note.id,
      { text: '<p>{{c1::Tokyo}} is a city; {{c3::Osaka}} too.</p>' },
      NOW + 1,
      database,
    )
    expect(dropped.cards.map((card) => card.ordinal)).toEqual([1, 3])
    expect(dropped.cards[0]?.id).toBe(c1?.id)
    expect(await listCardsByDeck(deck.id, database)).toHaveLength(2)

    const restored = await updateNote(
      note.id,
      { text: TOKYO, extra: '<p>Since 1868</p>' },
      NOW + 2,
      database,
    )
    expect(restored.cards.map((card) => card.ordinal)).toEqual([1, 2])
    expect(restored.cards[1]?.id).toBe(c2?.id)
    expect(restored.note.fields.Extra).toBe('<p>Since 1868</p>')
  })

  it('does not convert a cloze note into a basic one', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    const { note } = await createNote(
      { deckId: deck.id, type: 'cloze', text: TOKYO },
      NOW,
      database,
    )
    await expect(
      updateNote(note.id, { type: 'basic' }, NOW + 1, database),
    ).rejects.toThrow('เปลี่ยนประเภทของโน้ตเติมคำไม่ได้')
  })
})
