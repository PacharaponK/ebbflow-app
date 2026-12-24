import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { db } from '@/db/db'
import {
  countStarterCards,
  getStarterDeckCatalog,
  loadAllStarterDecks,
} from '@/features/decks/starter-decks'
import { StarterDecksPage } from '@/features/decks/StarterDecksPage'
import { setLocale } from '@/lib/i18n'

const CAREER_DECK_IDS = [
  'vocab-business',
  'vocab-developer',
  'vocab-marketing',
  'vocab-product-ux',
  'vocab-data-analytics',
  'vocab-finance-startup',
] as const

function normalizeTerm(front: string): string {
  return front
    .replace(/\s*\([^)]+\)\s*$/, '')
    .trim()
    .toLowerCase()
}

describe('Domain vocabulary starter decks data integrity', () => {
  it('provides 6 career decks with 50 unique, well-formed bilingual cards each (300 unique terms total)', async () => {
    const [thDecks, enDecks] = await Promise.all([
      loadAllStarterDecks('th'),
      loadAllStarterDecks('en'),
    ])

    const thById = new Map(thDecks.map((deck) => [deck.id, deck]))
    const enById = new Map(enDecks.map((deck) => [deck.id, deck]))

    const thCareer = getStarterDeckCatalog('th').filter(
      (deck) => deck.category === 'career',
    )
    expect(thCareer.map((deck) => deck.id)).toEqual(CAREER_DECK_IDS)

    const globalTerms = new Map<string, string>()

    for (const id of CAREER_DECK_IDS) {
      const thDeck = thById.get(id)
      const enDeck = enById.get(id)
      expect(thDeck, `Missing Thai deck ${id}`).toBeDefined()
      expect(enDeck, `Missing English deck ${id}`).toBeDefined()
      if (!thDeck || !enDeck) continue

      expect(thDeck.notes).toHaveLength(50)
      expect(enDeck.notes).toHaveLength(50)
      expect(thDeck.noteCount).toBe(50)
      expect(thDeck.cardCount).toBe(50)
      expect(countStarterCards(thDeck)).toBe(50)
      expect(thDeck.subtopics).toHaveLength(5)

      const subtopicCounts = new Map<string, number>()

      for (let i = 0; i < thDeck.notes.length; i++) {
        const thNote = thDeck.notes[i]!
        const enNote = enDeck.notes[i]!

        expect(thNote.type).toBe('basic')
        expect(enNote.type).toBe('basic')
        expect(thNote.front).toBe(enNote.front)
        expect(thNote.front).toMatch(/\((n|v|adj|adv|phr|abbr)\.\)$/)

        // Both locales have 2 lines: meaning on line 1, quoted English example on line 2.
        const thLines = thNote.back.split('\n')
        const enLines = enNote.back.split('\n')
        expect(thLines).toHaveLength(2)
        expect(enLines).toHaveLength(2)
        expect(thLines[0]!.trim().length).toBeGreaterThan(2)
        expect(enLines[0]!.trim().length).toBeGreaterThan(2)
        expect(thLines[0]).not.toBe(enLines[0])
        expect(thLines[1]).toMatch(/^".+"$/)
        expect(enLines[1]).toBe(thLines[1])

        // Tags: [domainTag, subtopicTag]
        expect(thNote.tags).toHaveLength(2)
        expect(enNote.tags).toEqual(thNote.tags)
        const subtopic = thNote.tags![1]!
        expect(thDeck.subtopics).toContain(subtopic)
        subtopicCounts.set(subtopic, (subtopicCounts.get(subtopic) ?? 0) + 1)

        // Unique term across all 6 career decks (300 unique terms total).
        const normalized = normalizeTerm(thNote.front)
        expect(
          globalTerms.has(normalized),
          `Duplicate term "${thNote.front}" in ${id} (already in ${globalTerms.get(normalized)})`,
        ).toBe(false)
        globalTerms.set(normalized, id)
      }

      for (const subtopic of thDeck.subtopics ?? []) {
        expect(subtopicCounts.get(subtopic), `${id}:${subtopic} count`).toBe(10)
      }
    }

    expect(globalTerms.size).toBe(300)
  })

  it('provides a 120-card TOEIC deck whose terms do not repeat any other deck', async () => {
    const [thDecks, enDecks] = await Promise.all([
      loadAllStarterDecks('th'),
      loadAllStarterDecks('en'),
    ])
    const thDeck = thDecks.find((deck) => deck.id === 'vocab-toeic')!
    const enDeck = enDecks.find((deck) => deck.id === 'vocab-toeic')!

    expect(thDeck.category).toBe('languages')
    expect(thDeck.notes).toHaveLength(120)
    expect(countStarterCards(thDeck)).toBe(120)
    expect(enDeck.subtopics).toEqual(thDeck.subtopics)

    const seen = new Set(
      thDecks
        .filter((deck) => deck.id !== 'vocab-toeic')
        .flatMap((deck) => deck.notes.map((note) => normalizeTerm(note.front))),
    )
    const subtopicCounts = new Map<string, number>()

    thDeck.notes.forEach((thNote, i) => {
      const enNote = enDeck.notes[i]!
      const term = normalizeTerm(thNote.front)
      expect(enNote.front).toBe(thNote.front)
      expect(enNote.tags).toEqual(thNote.tags)
      expect(thNote.front).toMatch(/\((n|v|adj|adv|prep|conj|phr)\.\)$/)
      expect(seen.has(term), `Duplicate term "${thNote.front}"`).toBe(false)
      seen.add(term)

      const [thMeaning, thExample, ...thRest] = thNote.back.split('\n')
      const [enMeaning, enExample] = enNote.back.split('\n')
      expect(thRest).toHaveLength(0)
      expect(thMeaning, `Thai meaning of "${thNote.front}"`).toMatch(/[฀-๿]/)
      expect(enMeaning, `English meaning of "${thNote.front}"`).not.toMatch(/[฀-๿]/)
      expect(enExample).toBe(thExample)
      expect(thExample).toMatch(/^".+"$/)
      // The example must actually use the word (stem only, so inflected forms pass).
      expect(thExample!.toLowerCase(), `Example for "${thNote.front}"`).toContain(
        term.slice(0, 5),
      )

      expect(thNote.tags).toHaveLength(2)
      expect(thNote.tags![0]).toBe('toeic')
      const subtopic = thNote.tags![1]!
      subtopicCounts.set(subtopic, (subtopicCounts.get(subtopic) ?? 0) + 1)
    })

    expect([...subtopicCounts.keys()]).toEqual(thDeck.subtopics)
    expect([...subtopicCounts.values()]).toEqual(Array(12).fill(10))
  })
})

describe('StarterDecksPage career filter, preview, and install', () => {
  beforeEach(() => {
    setLocale('th')
  })

  it('filters career decks, previews 5 sample cards, updates preview on locale switch, and installs all 50 cards', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app/starter-decks']}>
        <LanguageSwitcher mode="app" />
        <StarterDecksPage />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'คำศัพท์สายงาน' }))
    const list = screen.getByRole('list', { name: 'รายการสำรับพร้อมใช้งาน' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(6)

    const businessCard = within(list).getByRole('listitem', {
      name: 'คำศัพท์ Business และการทำงาน',
    })
    expect(within(businessCard).getByText('50 โน้ต · 50 การ์ด')).toBeInTheDocument()

    // Expand inline preview
    const previewToggle = within(businessCard).getByRole('button', {
      name: 'ดูตัวอย่างคำศัพท์',
    })
    expect(previewToggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(previewToggle)

    expect(
      await within(businessCard).findByText('ตัวอย่าง 5 จาก 50 โน้ต'),
    ).toBeInTheDocument()
    expect(within(businessCard).getByText('Agenda (n.)')).toBeInTheDocument()
    expect(within(businessCard).getByText(/วาระการประชุม/)).toBeInTheDocument()
    expect(
      within(businessCard).getByRole('button', { name: 'ซ่อนตัวอย่างคำศัพท์' }),
    ).toHaveAttribute('aria-expanded', 'true')

    // Switch locale while preview is open — preview content updates to English
    await user.click(screen.getByRole('button', { name: 'EN' }))
    const englishBusinessCard = within(
      screen.getByRole('list', { name: 'Starter decks list' }),
    ).getByRole('listitem', { name: 'Business & Workplace Vocabulary' })
    expect(
      await within(englishBusinessCard).findByText('Showing 5 of 50 notes'),
    ).toBeInTheDocument()
    expect(
      within(englishBusinessCard).getByText(/A structured list of topics/),
    ).toBeInTheDocument()

    // Collapse preview
    await user.click(
      within(englishBusinessCard).getByRole('button', { name: 'Hide preview' }),
    )
    expect(
      within(englishBusinessCard).queryByText('Showing 5 of 50 notes'),
    ).not.toBeInTheDocument()

    // Switch back to Thai and install the 50-card deck
    await user.click(screen.getByRole('button', { name: 'ไทย' }))
    const thaiDevCard = within(
      screen.getByRole('list', { name: 'รายการสำรับพร้อมใช้งาน' }),
    ).getByRole('listitem', { name: 'คำศัพท์ Software Developer' })
    await user.click(within(thaiDevCard).getByRole('button', { name: 'เพิ่มสำรับนี้' }))

    expect(await within(thaiDevCard).findByText('มีในสำรับแล้ว')).toBeInTheDocument()
    expect(await db.decks.count()).toBe(1)
    expect(await db.notes.count()).toBe(50)
    expect(await db.cards.count()).toBe(50)
  })
})
