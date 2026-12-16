import { type Card, CardState, type Deck, type Note } from '@/db/types'
import { learningDayStart, nextLearningDayStart } from '@/lib/time'

/** One card in the browser, joined with its note and deck. */
export interface BrowseRow {
  card: Card
  note: Note
  deck: Deck
  /** Lower-cased visible text of all the note's fields, for text search. */
  text: string
}

export type CardStatus = 'new' | 'learn' | 'review' | 'due' | 'suspended'

export const CARD_STATUSES: readonly CardStatus[] = [
  'new',
  'learn',
  'review',
  'due',
  'suspended',
]

type Term =
  | { kind: 'text'; value: string; negate: boolean }
  | { kind: 'tag'; pattern: RegExp | null; negate: boolean }
  | { kind: 'deck'; pattern: RegExp; negate: boolean }
  | { kind: 'is'; status: CardStatus; negate: boolean }

const TOKEN = /(-)?(?:(tag|deck|is):)?(?:"([^"]*)"?|(\S+))/gi

export function isCardStatus(value: string): value is CardStatus {
  return (CARD_STATUSES as readonly string[]).includes(value)
}

/**
 * A name pattern: `*` matches anything, case is ignored, and a parent name also matches
 * its children (`deck:ภาษา` matches `ภาษา::ญี่ปุ่น`, `tag:jlpt` matches `jlpt::n5`).
 */
function namePattern(value: string): RegExp {
  const body = value
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${body}(?:::.*)?$`, 'iu')
}

/**
 * Parses the search box. Words must all appear; `"a phrase"` keeps spaces; `tag:x`,
 * `deck:x` and `is:new|learn|review|due|suspended` filter; `-` in front excludes.
 */
export function parseQuery(query: string): Term[] {
  const terms: Term[] = []
  for (const match of query.matchAll(TOKEN)) {
    const negate = match[1] === '-'
    const key = match[2]?.toLowerCase()
    const value = match[3] ?? match[4] ?? ''
    if (!value) continue
    if (key === 'tag') {
      terms.push({
        kind: 'tag',
        pattern: value.toLowerCase() === 'none' ? null : namePattern(value),
        negate,
      })
    } else if (key === 'deck') {
      terms.push({ kind: 'deck', pattern: namePattern(value), negate })
    } else if (key === 'is' && isCardStatus(value.toLowerCase())) {
      terms.push({ kind: 'is', status: value.toLowerCase() as CardStatus, negate })
    } else {
      const text = key && !match[3] ? `${key}:${value}` : value
      terms.push({ kind: 'text', value: text.toLocaleLowerCase(), negate })
    }
  }
  return terms
}

/** End of today's learning day: cards due before it count as due today. */
export function dueCutoff(now: number, rolloverHour: number): number {
  return nextLearningDayStart(learningDayStart(now, rolloverHour))
}

export function matchesStatus(
  card: Card,
  status: CardStatus,
  now: number,
  cutoff: number,
): boolean {
  switch (status) {
    case 'new':
      return card.state === CardState.New
    case 'learn':
      return card.state === CardState.Learning || card.state === CardState.Relearning
    case 'review':
      return card.state === CardState.Review
    case 'suspended':
      return card.suspended
    case 'due':
      return (
        card.state !== CardState.New &&
        !card.suspended &&
        !(card.buriedUntil !== undefined && card.buriedUntil > now) &&
        card.due < cutoff
      )
  }
}

function matchesTerm(row: BrowseRow, term: Term, now: number, cutoff: number): boolean {
  switch (term.kind) {
    case 'text':
      return row.text.includes(term.value)
    case 'tag': {
      const { pattern } = term
      return pattern === null
        ? row.note.tags.length === 0
        : row.note.tags.some((tag) => pattern.test(tag))
    }
    case 'deck':
      return term.pattern.test(row.deck.name)
    case 'is':
      return matchesStatus(row.card, term.status, now, cutoff)
  }
}

export interface BrowseFilter {
  query: string
  /** Only this deck and its child decks. */
  deck?: Deck
  status?: CardStatus
  now: number
  rolloverHour: number
}

export function filterRows(
  rows: readonly BrowseRow[],
  filter: BrowseFilter,
): BrowseRow[] {
  const terms = parseQuery(filter.query)
  const cutoff = dueCutoff(filter.now, filter.rolloverHour)
  const { deck, status, now } = filter
  return rows.filter(
    (row) =>
      (!deck || row.deck.id === deck.id || row.deck.name.startsWith(`${deck.name}::`)) &&
      (!status || matchesStatus(row.card, status, now, cutoff)) &&
      terms.every((term) => matchesTerm(row, term, now, cutoff) !== term.negate),
  )
}

export type SortKey = 'created' | 'due' | 'interval' | 'difficulty' | 'lapses' | 'reps'
export type SortDirection = 'asc' | 'desc'

export const SORT_KEYS: readonly SortKey[] = [
  'created',
  'due',
  'interval',
  'difficulty',
  'lapses',
  'reps',
]

/** The direction each sort starts in: newest, soonest due, longest, hardest, most. */
export const DEFAULT_DIRECTION: Record<SortKey, SortDirection> = {
  created: 'desc',
  due: 'asc',
  interval: 'desc',
  difficulty: 'desc',
  lapses: 'desc',
  reps: 'desc',
}

/** The value a card sorts by; null (new cards have no due date or difficulty) sorts last. */
function sortValue(card: Card, key: SortKey): number | null {
  const isNew = card.state === CardState.New
  switch (key) {
    case 'created':
      return card.createdAt
    case 'due':
      return isNew ? null : card.due
    case 'interval':
      return isNew ? null : card.scheduledDays
    case 'difficulty':
      return isNew ? null : card.difficulty
    case 'lapses':
      return card.lapses
    case 'reps':
      return card.reps
  }
}

export function sortRows(
  rows: readonly BrowseRow[],
  key: SortKey,
  direction: SortDirection,
): BrowseRow[] {
  const sign = direction === 'asc' ? 1 : -1
  return rows.toSorted((a, b) => {
    const va = sortValue(a.card, key)
    const vb = sortValue(b.card, key)
    if (va !== vb) {
      if (va === null) return 1
      if (vb === null) return -1
      return (va - vb) * sign
    }
    return (
      b.card.createdAt - a.card.createdAt ||
      a.card.ordinal - b.card.ordinal ||
      a.card.id.localeCompare(b.card.id)
    )
  })
}

/** Adds a search term unless the query already has it. Quotes values with spaces. */
export function addTerm(query: string, key: 'tag' | 'deck', value: string): string {
  const term = `${key}:${/\s/.test(value) ? `"${value}"` : value}`
  const trimmed = query.trim()
  if (trimmed.split(/\s+/).includes(term)) return trimmed
  return trimmed ? `${trimmed} ${term}` : term
}
