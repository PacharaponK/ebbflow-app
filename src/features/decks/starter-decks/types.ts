import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'

export type StarterDeckCategoryId =
  'all' | 'start' | 'career' | 'languages' | 'medicine' | 'cs'

export type StarterDeckCategory = Exclude<StarterDeckCategoryId, 'all'>

/** Lightweight metadata rendered immediately on /app/starter-decks before notes are loaded. */
export interface StarterDeckMeta {
  id: string
  name: string
  category: StarterDeckCategory
  badgeClass: string
  description: string
  noteCount: number
  cardCount: number
  /** Optional subtopic tags for domain vocabulary decks. */
  subtopics?: readonly string[]
}

/** Full starter deck template with its localized notes loaded. */
export interface StarterDeckTemplate extends StarterDeckMeta {
  notes: readonly CreateDeckNoteInput[]
}

/**
 * Compact bilingual vocabulary entry used by workplace domain starter decks.
 * Keeping Thai and English meanings together guarantees 1:1 parity across locales.
 */
export interface BilingualVocabEntry {
  front: string
  meaningTh: string
  meaningEn: string
  example: string
  subtopic: string
}

/** Builds localized basic flashcards from compact bilingual entries. */
export function buildDomainVocabNotes(
  domainTag: string,
  entries: readonly BilingualVocabEntry[],
  locale: Locale,
): readonly CreateDeckNoteInput[] {
  return entries.map((entry) => ({
    type: 'basic',
    front: entry.front,
    back: `${locale === 'th' ? entry.meaningTh : entry.meaningEn}\n"${entry.example}"`,
    tags: [domainTag, entry.subtopic],
  }))
}
