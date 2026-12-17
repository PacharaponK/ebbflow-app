import type { Deck, Note } from '@/db/types'
import { buildCsv } from '@/lib/export/csv'
import {
  guessRoles,
  looksLikeHeader,
  parseDelimited,
  planCsvImport,
} from '@/lib/import/csv'

const T = 1_700_000_000_000

const deck = (id: string, name: string, deletedAt?: number): Deck => ({
  id,
  name,
  configId: 'default',
  createdAt: T,
  updatedAt: T,
  deletedAt,
})

const note = (
  id: string,
  deckId: string,
  fields: Note['fields'],
  over: Partial<Note> = {},
): Note => ({
  id,
  deckId,
  type: 'basic',
  fields,
  tags: [],
  createdAt: T,
  updatedAt: T,
  ...over,
})

const DECKS = [
  deck('jp', 'ภาษา::ญี่ปุ่น'),
  deck('lang', 'ภาษา'),
  deck('other', 'อื่นๆ'),
  deck('gone', 'ลบแล้ว', T),
]

const NOTES = [
  note(
    'cat',
    'jp',
    {
      Front: '<p><b>猫</b> <img src="a.png"></p>',
      Back: '<p>แมว, "neko"</p><p>[sound:a.mp3]</p>',
    },
    { tags: ['สัตว์', 'n5'], createdAt: T + 2 },
  ),
  note(
    'tokyo',
    'jp',
    { Text: '<p>{{c1::東京}}</p>', Extra: '' },
    { type: 'cloze', createdAt: T + 1 },
  ),
  note('hello', 'lang', { Front: '#hello: x', Back: 'สวัสดี' }),
  note('deleted', 'jp', { Front: 'x', Back: 'y' }, { deletedAt: T }),
  note('in-deleted-deck', 'gone', { Front: 'x', Back: 'y' }),
  note('elsewhere', 'other', { Front: 'one', Back: 'two' }),
]

describe('CSV export', () => {
  it('writes plain text with a header row, for spreadsheets', () => {
    const { text, count } = buildCsv(NOTES, DECKS, { html: false })
    expect(count).toBe(4)
    expect(text.startsWith('﻿')).toBe(true)
    expect(text.slice(1).split('\r\n')).toEqual([
      '"ด้านหน้า","ด้านหลัง","แท็ก","สำรับ"',
      '"#hello: x","สวัสดี","","ภาษา"',
      '"{{c1::東京}}","","","ภาษา::ญี่ปุ่น"',
      '"猫","แมว, ""neko""","สัตว์ n5","ภาษา::ญี่ปุ่น"',
      '"one","two","","อื่นๆ"',
      '',
    ])
  })

  it('keeps one deck and the decks inside it', () => {
    const { count } = buildCsv(NOTES, DECKS, { deckId: 'lang', html: false })
    expect(count).toBe(3)
    expect(buildCsv(NOTES, DECKS, { deckId: 'jp', html: false }).count).toBe(2)
  })

  it('keeps the formatting with Anki’s header lines when asked', () => {
    const { text } = buildCsv(NOTES, DECKS, { deckId: 'jp', html: true })
    const lines = text.slice(1).split('\r\n')
    expect(lines.slice(0, 5)).toEqual([
      '#separator:comma',
      '#html:true',
      '#columns:Front,Back,Tags,Deck',
      '#tags column:3',
      '#deck column:4',
    ])
    expect(text).toContain('"<p><b>猫</b> <img src=""a.png""></p>"')
    expect(text).toContain('[sound:a.mp3]')
  })

  it.each([false, true])(
    'reads back through the CSV import (formatting kept: %s)',
    (html) => {
      const file = parseDelimited(buildCsv(NOTES, DECKS, { html }).text)
      const header = looksLikeHeader(file.rows[0]!) ? file.rows[0]! : null
      expect(header !== null).toBe(!html)
      const roles = guessRoles(file, header)
      expect(roles).toEqual(['front', 'back', 'tags', 'deck'])
      const plan = planCsvImport(file, {
        roles,
        skipFirstRow: header !== null,
        noteType: 'basic',
        deckName: 'นำเข้า',
        existing: [],
      })
      expect(plan.bundle.decks.map((d) => d.name).toSorted()).toEqual([
        'ภาษา',
        'ภาษา::ญี่ปุ่น',
        'อื่นๆ',
      ])
      const fronts = plan.bundle.notes.map((n) => n.fields.Front)
      expect(fronts).toContain(html ? '#hello: x' : '<p>#hello: x</p>')
      const cat = plan.bundle.notes.find((n) => n.fields.Front?.includes('猫'))!
      expect(cat.tags).toEqual(['สัตว์', 'n5'])
      expect(cat.fields.Front).toBe(
        html ? '<p><b>猫</b> <img src="a.png"></p>' : '<p>猫</p>',
      )
    },
  )
})
