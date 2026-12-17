import { EbbflowDB } from '@/db/db'
import { createDeck, createNote, listDecks } from '@/db/repositories'
import { writeBundle } from '@/lib/import/collection'
import {
  type CsvImportOptions,
  guessNoteType,
  guessRoles,
  looksLikeHeader,
  parseDelimited,
  planCsvImport,
} from '@/lib/import/csv'

const NOW = new Date('2026-03-10T12:00:00').getTime()

function options(over: Partial<CsvImportOptions> = {}): CsvImportOptions {
  return {
    roles: ['front', 'back'],
    skipFirstRow: false,
    noteType: 'basic',
    deckName: 'นำเข้า',
    existing: [],
    ...over,
  }
}

describe('reading delimited files', () => {
  it('reads quoted cells with commas, quotes and line breaks', () => {
    const file = parseDelimited(
      '﻿front,back\r\n"a, b","say ""hi""\nthere"\r\nplain,text\r\n',
    )
    expect(file.delimiter).toBe(',')
    expect(file.rows).toEqual([
      ['front', 'back'],
      ['a, b', 'say "hi"\nthere'],
      ['plain', 'text'],
    ])
  })

  it('guesses tabs and semicolons', () => {
    expect(parseDelimited('猫\tแมว\n犬\tสุนัข').delimiter).toBe('\t')
    expect(parseDelimited('a;b\nc;d').delimiter).toBe(';')
    // Commas inside the text do not fool it when every line has one tab.
    expect(parseDelimited('one, two\tหนึ่ง, สอง\nthree\tสาม').delimiter).toBe('\t')
  })

  it("reads Anki's plain-text export header lines", () => {
    const file = parseDelimited(
      '#separator:tab\n#html:true\n#tags column:3\n#deck column:4\n' +
        '<b>猫</b>\tแมว\tสัตว์ ญี่ปุ่น\tภาษา::ญี่ปุ่น\n',
    )
    expect(file.html).toBe(true)
    expect(file.rows).toEqual([['<b>猫</b>', 'แมว', 'สัตว์ ญี่ปุ่น', 'ภาษา::ญี่ปุ่น']])
    expect(guessRoles(file, null)).toEqual(['front', 'back', 'tags', 'deck'])
  })

  it('refuses empty and single-column files', () => {
    expect(() => parseDelimited('\n\n')).toThrow('ไม่มีข้อมูล')
    expect(() => parseDelimited('just one column\nanother')).toThrow('อย่างน้อย 2 คอลัมน์')
  })

  it('spots a header row and names tag and deck columns from it', () => {
    const file = parseDelimited('Deck,Front,Back,Tags\nx,a,b,t')
    expect(looksLikeHeader(file.rows[0]!)).toBe(true)
    expect(looksLikeHeader(['猫', 'แมว'])).toBe(false)
    expect(guessRoles(file, file.rows[0]!)).toEqual(['deck', 'front', 'back', 'tags'])
  })

  it('guesses cloze when most fronts hide words', () => {
    const rows = [['{{c1::東京}} คือ'], ['{{c1::パリ}}'], ['plain']]
    expect(guessNoteType(rows, 0)).toBe('cloze')
    expect(guessNoteType([['a'], ['b']], 0)).toBe('basic')
  })
})

describe('turning rows into notes', () => {
  it('makes one note per row, in file order, with HTML fields and tags', () => {
    const file = parseDelimited('front,back,tags\n猫,แมว,สัตว์ ญี่ปุ่น\n<b>犬</b>,a < b,\n')
    const plan = planCsvImport(
      file,
      options({ roles: ['front', 'back', 'tags'], skipFirstRow: true }),
      NOW,
    )
    expect(plan.noteCount).toBe(2)
    expect(plan.cardCount).toBe(2)
    expect(plan.bundle.decks.map((d) => d.name)).toEqual(['นำเข้า'])
    const [cat, dog] = plan.bundle.notes
    expect(cat!.fields).toEqual({ Front: '<p>猫</p>', Back: '<p>แมว</p>' })
    expect(cat!.tags).toEqual(['สัตว์', 'ญี่ปุ่น'])
    expect(dog!.fields).toEqual({ Front: '<b>犬</b>', Back: '<p>a &lt; b</p>' })
    expect(plan.bundle.cards[0]!.createdAt).toBeLessThan(plan.bundle.cards[1]!.createdAt)
  })

  it('makes two cards per note for basic + reversed, and one per cloze', () => {
    const reversed = planCsvImport(
      parseDelimited('a,b\nc,d'),
      options({ noteType: 'basic-reversed' }),
      NOW,
    )
    expect(reversed.cardCount).toBe(4)
    const cloze = planCsvImport(
      parseDelimited('{{c1::東京}} และ {{c2::大阪}},ญี่ปุ่น\nไม่มีคำที่ซ่อน,x'),
      options({ noteType: 'cloze' }),
      NOW,
    )
    expect(cloze.noteCount).toBe(1)
    expect(cloze.bundle.cards.map((c) => c.ordinal)).toEqual([1, 2])
    expect(cloze.bundle.notes[0]!.fields.Extra).toBe('<p>ญี่ปุ่น</p>')
    expect(cloze.incomplete).toEqual([2])
  })

  it('skips incomplete rows and duplicates, in the file and already stored', () => {
    const file = parseDelimited('a,1\n,2\nb,\nA,3\nc,4')
    const plan = planCsvImport(
      file,
      options({ existing: [{ deckName: 'นำเข้า', front: '<p>c</p>' }] }),
      NOW,
    )
    expect(plan.bundle.notes.map((n) => n.fields.Front)).toEqual(['<p>a</p>'])
    expect(plan.incomplete).toEqual([2, 3])
    expect(plan.duplicates).toBe(2)
  })

  it('puts rows into the deck their deck column names', () => {
    const file = parseDelimited('ภาษา::ญี่ปุ่น,猫,แมว\n,犬,สุนัข\nภาษา::ญี่ปุ่น,鳥,นก')
    const plan = planCsvImport(file, options({ roles: ['deck', 'front', 'back'] }), NOW)
    expect(plan.bundle.decks.map((d) => d.name)).toEqual(['ภาษา::ญี่ปุ่น', 'นำเข้า'])
    const japanese = plan.bundle.decks[0]!.id
    expect(plan.bundle.notes.filter((n) => n.deckId === japanese)).toHaveLength(2)
  })

  it('adds to an existing deck with the same name and creates missing parents', async () => {
    const database = new EbbflowDB(`csv-${crypto.randomUUID()}`)
    const mine = await createDeck({ name: 'คำศัพท์' }, NOW, database)
    await createNote(
      { deckId: mine.id, type: 'basic', front: '<p>猫</p>', back: '<p>แมว</p>' },
      NOW,
      database,
    )
    const file = parseDelimited('คำศัพท์,猫,แมว\nคำศัพท์,犬,สุนัข\nภาษา::ญี่ปุ่น,鳥,นก')
    const plan = planCsvImport(
      file,
      options({
        roles: ['deck', 'front', 'back'],
        existing: [{ deckName: 'คำศัพท์', front: '<p>猫</p>' }],
      }),
      NOW,
    )
    expect(plan.duplicates).toBe(1)
    await writeBundle(plan.bundle, NOW, database)
    const decks = await listDecks(database)
    expect(decks.map((d) => d.name).toSorted()).toEqual(['คำศัพท์', 'ภาษา', 'ภาษา::ญี่ปุ่น'])
    expect(await database.notes.where('deckId').equals(mine.id).count()).toBe(2)
  })
})
