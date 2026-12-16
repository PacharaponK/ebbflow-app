import type { Deck, Note } from '@/db/types'
import { CardState } from '@/db/types'
import {
  addTerm,
  type BrowseRow,
  filterRows,
  parseQuery,
  sortRows,
} from '@/features/browse/card-search'
import { makeCard, makeReviewCard } from './fixtures'

const NOW = new Date('2026-03-10T12:00:00').getTime()
const DAY = 86_400_000

function deck(id: string, name: string): Deck {
  return { id, name, configId: 'default', createdAt: 0, updatedAt: 0 }
}

function note(id: string, deckId: string, tags: string[] = []): Note {
  return { id, deckId, type: 'basic', fields: {}, tags, createdAt: 0, updatedAt: 0 }
}

const japanese = deck('d1', 'ภาษา::ญี่ปุ่น')
const language = deck('d0', 'ภาษา')
const medicine = deck('d2', 'การแพทย์')

function row(
  id: string,
  text: string,
  d: Deck,
  tags: string[],
  card: Partial<BrowseRow['card']> = {},
): BrowseRow {
  return {
    card: makeCard({ createdAt: NOW, ...card, id, noteId: `n-${id}`, deckId: d.id }),
    note: note(`n-${id}`, d.id, tags),
    deck: d,
    text,
  }
}

const rows: BrowseRow[] = [
  row('eat', '食べる\nกิน', japanese, ['jlpt::n5', 'verb'], { createdAt: NOW - 3 * DAY }),
  row('drink', '飲む\nดื่ม', japanese, ['jlpt::n5', 'verb'], {
    ...makeReviewCard(NOW - DAY, { difficulty: 7, scheduledDays: 4 }),
    createdAt: NOW - 2 * DAY,
  }),
  row('heart', 'หัวใจ\nheart', medicine, [], {
    ...makeReviewCard(NOW + 5 * DAY, { difficulty: 3, scheduledDays: 20, lapses: 2 }),
    createdAt: NOW - DAY,
  }),
  row('lung', 'ปอด\nlung', medicine, ['organ'], {
    state: CardState.Relearning,
    due: NOW + 60_000,
    suspended: true,
    createdAt: NOW,
  }),
  row('hello', 'こんにちは\nสวัสดี ตอนกลางวัน', language, ['greeting']),
]

function ids(query: string, extra: Partial<Parameters<typeof filterRows>[1]> = {}) {
  return filterRows(rows, { query, now: NOW, rolloverHour: 4, ...extra })
    .map((r) => r.card.id)
    .toSorted()
}

describe('parseQuery', () => {
  it('splits words, phrases, keys and negation', () => {
    expect(
      parseQuery('กิน "สวัสดี ตอน" tag:verb -deck:x is:due is:bogus').map((t) => [
        t.kind,
        t.negate,
      ]),
    ).toEqual([
      ['text', false],
      ['text', false],
      ['tag', false],
      ['deck', true],
      ['is', false],
      ['text', false],
    ])
  })
})

describe('filterRows', () => {
  it('matches every word, ignoring case', () => {
    expect(ids('HEART')).toEqual(['heart'])
    expect(ids('ดื่ม 飲む')).toEqual(['drink'])
    expect(ids('ดื่ม หัวใจ')).toEqual([])
    expect(ids('"สวัสดี ตอน"')).toEqual(['hello'])
  })

  it('filters by tag, with parents, wildcards and tag:none', () => {
    expect(ids('tag:jlpt')).toEqual(['drink', 'eat'])
    expect(ids('tag:JLPT::N5')).toEqual(['drink', 'eat'])
    expect(ids('tag:gr*')).toEqual(['hello'])
    expect(ids('tag:none')).toEqual(['heart'])
    expect(ids('-tag:verb')).toEqual(['heart', 'hello', 'lung'])
  })

  it('filters by deck name, including child decks', () => {
    expect(ids('deck:ภาษา')).toEqual(['drink', 'eat', 'hello'])
    expect(ids('deck:ภาษา::ญี่ปุ่น')).toEqual(['drink', 'eat'])
    expect(ids('deck:"การแพทย์"')).toEqual(['heart', 'lung'])
    expect(ids('', { deck: language })).toEqual(['drink', 'eat', 'hello'])
  })

  it('filters by state', () => {
    expect(ids('is:new')).toEqual(['eat', 'hello'])
    expect(ids('is:learn')).toEqual(['lung'])
    expect(ids('is:review')).toEqual(['drink', 'heart'])
    expect(ids('is:suspended')).toEqual(['lung'])
    // Suspended cards are never due; review cards due before the next 4 AM are.
    expect(ids('is:due')).toEqual(['drink'])
    expect(ids('', { status: 'due' })).toEqual(['drink'])
    expect(ids('-is:new -is:suspended')).toEqual(['drink', 'heart'])
  })

  it('treats unknown keys as plain text', () => {
    expect(ids('is:bogus')).toEqual([])
  })
})

const order = (key: Parameters<typeof sortRows>[1], dir: 'asc' | 'desc') =>
  sortRows(rows, key, dir).map((r) => r.card.id)

describe('sortRows', () => {
  it('sorts by created date, newest first by default', () => {
    expect(order('created', 'desc')).toEqual(['hello', 'lung', 'heart', 'drink', 'eat'])
  })

  it('puts new cards last when they have no value to sort by', () => {
    expect(order('due', 'asc')).toEqual(['drink', 'lung', 'heart', 'hello', 'eat'])
    expect(order('due', 'desc')).toEqual(['heart', 'lung', 'drink', 'hello', 'eat'])
    expect(order('difficulty', 'desc').slice(0, 2)).toEqual(['drink', 'heart'])
    expect(order('lapses', 'desc')[0]).toBe('heart')
  })
})

describe('addTerm', () => {
  it('appends a term once and quotes spaces', () => {
    expect(addTerm('', 'tag', 'verb')).toBe('tag:verb')
    expect(addTerm('กิน ', 'tag', 'verb')).toBe('กิน tag:verb')
    expect(addTerm('tag:verb', 'tag', 'verb')).toBe('tag:verb')
    expect(addTerm('', 'deck', 'a b')).toBe('deck:"a b"')
  })
})
