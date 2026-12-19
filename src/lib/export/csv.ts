import type { Deck, ID, Note } from '@/db/types'
import { isWithin } from '@/lib/deck-tree'
import { htmlToText, stripSounds } from '@/lib/html'
import { getLocale } from '@/lib/i18n'

/**
 * Notes as a CSV file: one row per note with its front, back, tags and deck. Plain text
 * by default, for spreadsheets; with `html`, the fields keep their formatting and the file
 * starts with the header lines Anki reads (this app's CSV import reads them too).
 */

export interface CsvExportOptions {
  /** Only this deck and the decks inside it; every deck when absent. */
  deckId?: ID
  /** Keep the fields' HTML, for Anki, instead of plain text. */
  html: boolean
}

const PLAIN_HEADERS = {
  th: ['ด้านหน้า', 'ด้านหลัง', 'แท็ก', 'สำรับ'],
  en: ['Front', 'Back', 'Tags', 'Deck'],
} as const

/** Always quoted, so commas, quotes, line breaks and a leading `#` survive. */
const cell = (value: string) => `"${value.replace(/"/g, '""')}"`

const row = (values: readonly string[]) => values.map(cell).join(',')

/** The two sides as stored: a cloze note's text and extra, or a basic note's front and back. */
function sides(note: Note): [string, string] {
  return note.type === 'cloze'
    ? [note.fields.Text ?? '', note.fields.Extra ?? '']
    : [note.fields.Front ?? '', note.fields.Back ?? '']
}

export function buildCsv(
  notes: readonly Note[],
  decks: readonly Deck[],
  options: CsvExportOptions,
): { text: string; count: number } {
  const live = decks.filter((deck) => deck.deletedAt === undefined)
  const scope = options.deckId ? live.find((deck) => deck.id === options.deckId) : null
  const deckNames = new Map(
    live
      .filter((deck) => !scope || isWithin(deck.name, scope.name))
      .map((deck) => [deck.id, deck.name]),
  )
  const field = options.html
    ? (html: string) => html.trim()
    : (html: string) => htmlToText(stripSounds(html)).replace(/[ \t]{2,}/g, ' ')

  const rows = notes
    .filter((note) => note.deletedAt === undefined && deckNames.has(note.deckId))
    .map((note) => ({ note, deck: deckNames.get(note.deckId)! }))
    .toSorted(
      (a, b) => a.deck.localeCompare(b.deck) || a.note.createdAt - b.note.createdAt,
    )
    .map(({ note, deck }) => {
      const [front, back] = sides(note)
      return row([field(front), field(back), note.tags.join(' '), deck])
    })

  const head = options.html
    ? [
        '#separator:comma',
        '#html:true',
        '#columns:Front,Back,Tags,Deck',
        '#tags column:3',
        '#deck column:4',
      ]
    : [row(PLAIN_HEADERS[getLocale()])]
  // The byte order mark tells Excel the file is UTF-8, so Thai shows correctly.
  return { text: `﻿${[...head, ...rows].join('\r\n')}\r\n`, count: rows.length }
}
