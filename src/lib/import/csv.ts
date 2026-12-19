import { parseTags } from '@/db/repositories'
import type { Card, Deck, ID, Note } from '@/db/types'
import { clozeNumbers } from '@/lib/cloze'
import { DEFAULT_CONFIG_ID } from '@/db/db'
import { normalizeDeckName, sameName } from '@/lib/deck-tree'
import { htmlToText, isBlankHtml, textToHtml } from '@/lib/html'
import { t } from '@/lib/i18n'
import { newId } from '@/lib/id'
import { newCardMemory } from '@/scheduler/defaults'
import type { ImportBundle } from './collection'

/**
 * CSV and other delimited text files: the common way to move cards between apps. Anki's
 * "Notes in Plain Text" export is read too, including its `#separator:`, `#html:`,
 * `#columns:` and `#… column:` header lines.
 */

export type Delimiter = ',' | '\t' | ';' | '|'

export interface DelimitedFile {
  rows: string[][]
  delimiter: Delimiter
  /** From Anki's `#html:` line; null when the file does not say. */
  html: boolean | null
  /** Column names from Anki's `#columns:` line, if any. */
  columns: string[] | null
  /** Column roles Anki's header lines name (`#tags column:3` etc.), by 0-based index. */
  hinted: Partial<Record<number, ColumnRole>>
}

export type ColumnRole = 'front' | 'back' | 'tags' | 'deck' | 'skip'

const SEPARATORS: Record<string, Delimiter> = {
  comma: ',',
  ',': ',',
  tab: '\t',
  '\t': '\t',
  semicolon: ';',
  ';': ';',
  pipe: '|',
  '|': '|',
}

/** RFC 4180: quoted cells may hold the delimiter, line breaks and `""` for a quote. */
function splitRows(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += char
    } else if (char === '"' && cell === '') quoted = true
    else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((value) => value.trim() !== ''))
}

/** The delimiter that splits the first lines into the same number of columns, most often. */
function guessDelimiter(lines: string[]): Delimiter {
  let best: Delimiter = ','
  let bestScore = 0
  for (const delimiter of ['\t', ';', ',', '|'] as const) {
    const counts = lines
      .slice(0, 20)
      .map((line) => splitRows(line, delimiter)[0]?.length ?? 1)
    const columns = counts[0] ?? 1
    if (columns < 2) continue
    const score = counts.filter((n) => n === columns).length * 10 + columns
    if (score > bestScore) {
      best = delimiter
      bestScore = score
    }
  }
  return best
}

/** Parses a delimited text file. Throws an Error with a message for the user. */
export function parseDelimited(input: string): DelimitedFile {
  const text = input.replace(/^﻿/, '')
  const lines = text.split(/\r?\n/)
  let delimiter: Delimiter | null = null
  let html: boolean | null = null
  let columns: string[] | null = null
  const hinted: DelimitedFile['hinted'] = {}
  let start = 0
  for (const line of lines) {
    const header = /^#([a-z ]+):(.*)$/i.exec(line)
    if (!header) break
    start += line.length + 1
    const key = header[1]!.trim().toLowerCase()
    const value = header[2]!.trim()
    if (key === 'separator') delimiter = SEPARATORS[value.toLowerCase()] ?? delimiter
    else if (key === 'html') html = value.toLowerCase() === 'true'
    else if (key === 'columns')
      columns = value.split(delimiter ?? '\t').map((c) => c.trim())
    else if (key === 'tags column' || key === 'deck column') {
      const index = Number.parseInt(value, 10) - 1
      if (index >= 0) hinted[index] = key === 'tags column' ? 'tags' : 'deck'
    } else if (key === 'notetype column' || key === 'guid column') {
      const index = Number.parseInt(value, 10) - 1
      if (index >= 0) hinted[index] = 'skip'
    }
  }
  const body = text.slice(start)
  const bodyLines = body.split(/\r?\n/).filter((line) => line.trim() !== '')
  if (bodyLines.length === 0)
    throw new Error(t('ไฟล์นี้ไม่มีข้อมูล', 'This file contains no data'))
  const chosen = delimiter ?? guessDelimiter(bodyLines)
  const rows = splitRows(body, chosen)
  if (rows.every((row) => row.length < 2)) {
    throw new Error(
      t(
        'อ่านคอลัมน์ในไฟล์ไม่ได้ ไฟล์ต้องมีอย่างน้อย 2 คอลัมน์ (ด้านหน้าและด้านหลัง)',
        'Could not read columns. The file must have at least 2 columns (Front and Back).',
      ),
    )
  }
  return { rows, delimiter: chosen, html, columns, hinted }
}

const HEADER_WORDS =
  /^(front|back|question|answer|text|extra|tags?|deck|notetype|คำถาม|คำตอบ|ด้านหน้า|ด้านหลัง|หน้า|หลัง|แท็ก|สำรับ|ข้อความ|คำศัพท์|ความหมาย)$/i

/** True when the first row reads like column names rather than a card. */
export function looksLikeHeader(row: readonly string[]): boolean {
  return row.filter((cell) => HEADER_WORDS.test(cell.trim())).length >= 2
}

/** Column roles to start from: Anki's hints, then front, back, and tags/deck by name. */
export function guessRoles(
  file: DelimitedFile,
  header: readonly string[] | null,
): ColumnRole[] {
  const width = Math.max(...file.rows.map((row) => row.length))
  const names = file.columns ?? header ?? []
  const roles: ColumnRole[] = Array.from({ length: width }, () => 'skip')
  for (const [index, role] of Object.entries(file.hinted)) {
    if (role) roles[Number(index)] = role
  }
  names.forEach((name, index) => {
    if (roles[index] !== 'skip') return
    if (/^(tags?|แท็ก)$/i.test(name.trim())) roles[index] = 'tags'
    else if (/^(deck|สำรับ)$/i.test(name.trim())) roles[index] = 'deck'
  })
  const free = roles.flatMap((role, index) =>
    role === 'skip' &&
    !file.hinted[index] &&
    !/^(tags?|แท็ก|deck|สำรับ)$/i.test(names[index] ?? '')
      ? [index]
      : [],
  )
  if (free[0] !== undefined) roles[free[0]] = 'front'
  if (free[1] !== undefined) roles[free[1]] = 'back'
  return roles
}

export type CsvNoteType = 'basic' | 'basic-reversed' | 'cloze'

export interface CsvImportOptions {
  roles: readonly ColumnRole[]
  skipFirstRow: boolean
  noteType: CsvNoteType
  /** Deck for rows without a deck column value. */
  deckName: string
  /** Notes already in the collection: rows with the same front in the same deck are skipped. */
  existing: readonly { deckName: string; front: string }[]
}

export interface CsvPlan {
  bundle: ImportBundle
  noteCount: number
  cardCount: number
  duplicates: number
  /** 1-based row numbers in the file that are missing a front, a back or a cloze. */
  incomplete: number[]
}

const HTML_TAG =
  /<(br|b|i|u|s|div|p|span|img|ul|ol|li|sup|sub|em|strong|code|pre|h[1-6])\b[^>]*>/i

function cellToHtml(cell: string, html: boolean | null): string {
  const value = cell.trim()
  if (html === true || (html === null && HTML_TAG.test(value))) return value
  return textToHtml(value)
}

/** The key two notes are compared by: their front's visible text, ignoring case and spaces. */
function duplicateKey(deckName: string, frontHtml: string): string {
  return `${deckName.toLocaleLowerCase()}\u0000${htmlToText(frontHtml).replace(/\s+/g, ' ').trim().toLocaleLowerCase()}`
}

/** The guessed note type: cloze when most fronts hide words with `{{c1::…}}`. */
export function guessNoteType(
  rows: readonly string[][],
  frontColumn: number,
): CsvNoteType {
  const fronts = rows.map((row) => row[frontColumn] ?? '').filter((cell) => cell.trim())
  const clozes = fronts.filter((cell) => /\{\{c\d+::/.test(cell)).length
  return fronts.length > 0 && clozes * 2 > fronts.length ? 'cloze' : 'basic'
}

/** Turns the rows into new notes and cards, ready for `writeBundle`. */
export function planCsvImport(
  file: DelimitedFile,
  options: CsvImportOptions,
  now = Date.now(),
): CsvPlan {
  const fallbackDeck = normalizeDeckName(options.deckName)
  const column = (role: ColumnRole) => options.roles.indexOf(role)
  const [front, back, tags, deck] = [
    column('front'),
    column('back'),
    column('tags'),
    column('deck'),
  ]
  if (front < 0)
    throw new Error(t('เลือกคอลัมน์ที่เป็นด้านหน้าก่อน', 'Choose a column for Front first'))

  const decks = new Map<string, Deck>()
  const deckFor = (name: string): Deck => {
    const key = [...decks.keys()].find((known) => sameName(known, name)) ?? name
    let found = decks.get(key)
    if (!found) {
      found = {
        id: newId(),
        name,
        configId: DEFAULT_CONFIG_ID,
        createdAt: now,
        updatedAt: now,
      }
      decks.set(name, found)
    }
    return found
  }

  const seen = new Set(
    options.existing.map((item) => duplicateKey(item.deckName, item.front)),
  )
  const notes: Note[] = []
  const cards: Card[] = []
  const incomplete: number[] = []
  let duplicates = 0

  file.rows.forEach((row, index) => {
    if (index === 0 && options.skipFirstRow) return
    const rowNumber = index + 1
    const time = now + index
    const frontHtml = cellToHtml(row[front] ?? '', file.html)
    const backHtml = back >= 0 ? cellToHtml(row[back] ?? '', file.html) : ''
    const ordinals =
      options.noteType === 'cloze'
        ? clozeNumbers(frontHtml)
        : options.noteType === 'basic-reversed'
          ? [0, 1]
          : [0]
    const needsBack = options.noteType !== 'cloze'
    if (
      isBlankHtml(frontHtml) ||
      (needsBack && isBlankHtml(backHtml)) ||
      ordinals.length === 0
    ) {
      incomplete.push(rowNumber)
      return
    }

    let deckName = fallbackDeck
    if (deck >= 0 && row[deck]?.trim()) {
      try {
        deckName = normalizeDeckName(row[deck])
      } catch {
        deckName = fallbackDeck
      }
    }
    const key = duplicateKey(deckName, frontHtml)
    if (seen.has(key)) {
      duplicates++
      return
    }
    seen.add(key)

    const target = deckFor(deckName)
    const note: Note = {
      id: newId(),
      deckId: target.id,
      type: options.noteType,
      fields:
        options.noteType === 'cloze'
          ? { Text: frontHtml, Extra: isBlankHtml(backHtml) ? '' : backHtml }
          : { Front: frontHtml, Back: backHtml },
      tags: tags >= 0 ? parseTags(row[tags] ?? '') : [],
      createdAt: time,
      updatedAt: time,
    }
    notes.push(note)
    for (const ordinal of ordinals) {
      cards.push({
        ...newCardMemory(time),
        id: newId(),
        noteId: note.id,
        deckId: target.id,
        ordinal,
        reps: 0,
        lapses: 0,
        suspended: false,
        createdAt: time,
        updatedAt: time,
      })
    }
  })

  return {
    bundle: {
      decks: [...decks.values()],
      deckConfigs: [],
      notes,
      cards,
      reviewLogs: [],
      media: [],
    },
    noteCount: notes.length,
    cardCount: cards.length,
    duplicates,
    incomplete,
  }
}

/** The first field of each stored note with its deck's name, for `existing`. */
export function existingFronts(
  notes: readonly Pick<Note, 'deckId' | 'fields' | 'deletedAt'>[],
  decks: ReadonlyMap<ID, string>,
): { deckName: string; front: string }[] {
  return notes.flatMap((note) => {
    const deckName = decks.get(note.deckId)
    if (note.deletedAt !== undefined || deckName === undefined) return []
    return [{ deckName, front: note.fields.Front ?? note.fields.Text ?? '' }]
  })
}
