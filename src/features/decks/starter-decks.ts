import type { EbbflowDB } from '@/db/db'
import type { CreateDeckNoteInput } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import {
  getTutorialDeck,
  installStarterDeck,
  TUTORIAL_DECK,
  TUTORIAL_DECK_BY_LOCALE,
} from './tutorial-deck'
import type {
  StarterDeckCategoryId,
  StarterDeckMeta,
  StarterDeckTemplate,
} from './starter-decks/types'

export type {
  BilingualVocabEntry,
  StarterDeckCategory,
  StarterDeckCategoryId,
  StarterDeckMeta,
  StarterDeckTemplate,
} from './starter-decks/types'

export { getTutorialDeck, installStarterDeck, TUTORIAL_DECK }

export const STARTER_DECK_CATEGORY_IDS: readonly StarterDeckCategoryId[] = [
  'all',
  'start',
  'career',
  'languages',
  'medicine',
  'cs',
]

export const STARTER_DECK_CATEGORY_LABELS: Record<
  Locale,
  Record<StarterDeckCategoryId, string>
> = {
  th: {
    all: 'ทั้งหมด',
    start: 'เริ่มต้น',
    career: 'คำศัพท์สายงาน',
    languages: 'ภาษา',
    medicine: 'การแพทย์',
    cs: 'วิทยาการคอมพิวเตอร์',
  },
  en: {
    all: 'All',
    start: 'Getting started',
    career: 'Work & Careers',
    languages: 'Languages',
    medicine: 'Medicine',
    cs: 'Computer Science',
  },
}

const CAREER_BADGE_CLASS =
  'bg-[#0D9488]/15 text-[#0F5E58] dark:bg-[#2DD4BF]/18 dark:text-[#7CEEE0]'

const ENGLISH_BADGE_CLASS =
  'bg-[#3E63DD]/15 text-[#2241A8] dark:bg-[#7B96FF]/20 dark:text-[#B4C3FF]'

function metaFromTemplate(template: StarterDeckTemplate): StarterDeckMeta {
  return {
    id: template.id,
    name: template.name,
    category: template.category,
    badgeClass: template.badgeClass,
    description: template.description,
    noteCount: template.noteCount,
    cardCount: template.cardCount,
  }
}

/**
 * Lightweight catalog metadata rendered synchronously on `/app/starter-decks`.
 * Full note payloads for non-tutorial decks live in lazily imported modules under
 * `./starter-decks/` so initial page loads stay fast while remaining 100% offline-cached.
 */
export const STARTER_DECK_CATALOG_BY_LOCALE: Record<Locale, readonly StarterDeckMeta[]> =
  {
    th: [
      metaFromTemplate(TUTORIAL_DECK_BY_LOCALE.th),
      {
        id: 'vocab-business',
        name: 'คำศัพท์ Business และการทำงาน',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 คำศัพท์ภาษาอังกฤษที่ใช้บ่อยในการประชุม ประสานงาน โปรเจกต์ ต่อรอง และกลยุทธ์ พร้อมประโยคตัวอย่าง',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['meeting', 'communication', 'project', 'negotiation', 'strategy'],
      },
      {
        id: 'vocab-developer',
        name: 'คำศัพท์ Software Developer',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 คำศัพท์ที่ใช้จริงในการรีวิวโค้ด สถาปัตยกรรมระบบ ดีบัก DevOps และงานวิศวกรรมซอฟต์แวร์',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['code-review', 'architecture', 'debugging', 'devops', 'engineering'],
      },
      {
        id: 'vocab-marketing',
        name: 'คำศัพท์ Marketing & Growth',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 คำศัพท์การตลาดที่ใช้บ่อยในฟันเนล ตัวชี้วัด คอนเทนต์ แคมเปญโฆษณา และการสร้างแบรนด์',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['funnel', 'metrics', 'content', 'campaigns', 'branding'],
      },
      {
        id: 'vocab-product-ux',
        name: 'คำศัพท์ Product & UX Design',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 คำศัพท์สายโปรดักต์และ UX/UI ครอบคลุมงานวิจัยผู้ใช้ ออกแบบ โรดแมป การส่งมอบ และการใช้งาน',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['discovery', 'ux-ui', 'roadmap', 'delivery', 'usability'],
      },
      {
        id: 'vocab-data-analytics',
        name: 'คำศัพท์ Data & Analytics',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 คำศัพท์สายข้อมูลและการวิเคราะห์ ทั้งตัวชี้วัด A/B testing สถิติ ไปป์ไลน์ข้อมูล และโมเดล',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['metrics', 'experimentation', 'statistics', 'pipeline', 'modeling'],
      },
      {
        id: 'vocab-finance-startup',
        name: 'คำศัพท์ Finance & Startup',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 คำศัพท์การเงินและสตาร์ทอัพ ครอบคลุมรายได้ ต้นทุน ตัวชี้วัดธุรกิจ การระดมทุน และโมเดลธุรกิจ',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['revenue', 'costs', 'metrics', 'fundraising', 'business-model'],
      },
      {
        id: 'vocab-toeic',
        name: 'คำศัพท์เตรียมสอบ TOEIC',
        category: 'languages',
        badgeClass: ENGLISH_BADGE_CLASS,
        description:
          '120 คำที่เจอบ่อยในแนวข้อสอบ TOEIC แบ่งเป็น 12 หมวด ตั้งแต่งานออฟฟิศ การเงิน การเดินทาง ไปจนถึงคำเชื่อมใน Part 5–6 พร้อมประโยคตัวอย่าง',
        noteCount: 120,
        cardCount: 120,
        subtopics: [
          'office',
          'personnel',
          'corporate',
          'finance',
          'purchasing',
          'manufacturing',
          'sales',
          'property',
          'travel',
          'dining-events',
          'health-safety',
          'linking-words',
        ],
      },
      {
        id: 'jlpt-n5-basics',
        name: 'คำศัพท์ภาษาญี่ปุ่นพื้นฐาน (JLPT N5)',
        category: 'languages',
        badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C] dark:text-[#F7A8CB]',
        description: 'คำศัพท์ที่ใช้บ่อยในระดับ N5 พร้อมตัวคันจิ คำอ่านฮิรางานะ และการ์ดแบบไป-กลับ',
        noteCount: 10,
        cardCount: 20,
      },
      {
        id: 'academic-english-vocab',
        name: 'คำศัพท์ภาษาอังกฤษเชิงวิชาการ',
        category: 'languages',
        badgeClass: ENGLISH_BADGE_CLASS,
        description: 'คำศัพท์สำคัญสำหรับการอ่านบทความวิชาการและข้อสอบ IELTS พร้อมความหมายภาษาไทย',
        noteCount: 10,
        cardCount: 10,
      },
      {
        id: 'medical-anatomy-vocab',
        name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์',
        category: 'medicine',
        badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8] dark:text-[#CDBEFD]',
        description: 'คำศัพท์พื้นฐานด้านกายวิภาคศาสตร์ เส้นประสาทสมอง และคำบอกทิศทางทางการแพทย์',
        noteCount: 10,
        cardCount: 10,
      },
      {
        id: 'algorithms-data-structures',
        name: 'อัลกอริทึมและโครงสร้างข้อมูล',
        category: 'cs',
        badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
        description: 'สรุปความซับซ้อนเชิงเวลา (Big-O) และหลักการทำงานของโครงสร้างข้อมูลยอดนิยม',
        noteCount: 8,
        cardCount: 8,
      },
    ],
    en: [
      metaFromTemplate(TUTORIAL_DECK_BY_LOCALE.en),
      {
        id: 'vocab-business',
        name: 'Business & Workplace Vocabulary',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 high-frequency workplace terms across meetings, communication, projects, negotiation, and strategy.',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['meeting', 'communication', 'project', 'negotiation', 'strategy'],
      },
      {
        id: 'vocab-developer',
        name: 'Software Developer Vocabulary',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 practical engineering terms for code reviews, architecture, debugging, DevOps, and daily dev work.',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['code-review', 'architecture', 'debugging', 'devops', 'engineering'],
      },
      {
        id: 'vocab-marketing',
        name: 'Marketing & Growth Vocabulary',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 essential marketing terms covering funnels, paid metrics, content, campaigns, and branding.',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['funnel', 'metrics', 'content', 'campaigns', 'branding'],
      },
      {
        id: 'vocab-product-ux',
        name: 'Product & UX Design Vocabulary',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 core product and UX terms across discovery, UI systems, roadmaps, delivery, and usability.',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['discovery', 'ux-ui', 'roadmap', 'delivery', 'usability'],
      },
      {
        id: 'vocab-data-analytics',
        name: 'Data & Analytics Vocabulary',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 analytics and ML terms spanning metrics, A/B experimentation, statistics, pipelines, and modeling.',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['metrics', 'experimentation', 'statistics', 'pipeline', 'modeling'],
      },
      {
        id: 'vocab-finance-startup',
        name: 'Finance & Startup Vocabulary',
        category: 'career',
        badgeClass: CAREER_BADGE_CLASS,
        description:
          '50 finance and startup terms covering revenue, burn rate, unit economics, fundraising, and business models.',
        noteCount: 50,
        cardCount: 50,
        subtopics: ['revenue', 'costs', 'metrics', 'fundraising', 'business-model'],
      },
      {
        id: 'vocab-toeic',
        name: 'TOEIC Prep Vocabulary',
        category: 'languages',
        badgeClass: ENGLISH_BADGE_CLASS,
        description:
          '120 words that come up often in TOEIC material, in 12 topics from office work, finance, and travel to Part 5–6 linking words.',
        noteCount: 120,
        cardCount: 120,
        subtopics: [
          'office',
          'personnel',
          'corporate',
          'finance',
          'purchasing',
          'manufacturing',
          'sales',
          'property',
          'travel',
          'dining-events',
          'health-safety',
          'linking-words',
        ],
      },
      {
        id: 'jlpt-n5-basics',
        name: 'Basic Japanese Vocabulary (JLPT N5)',
        category: 'languages',
        badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C] dark:text-[#F7A8CB]',
        description:
          'Essential JLPT N5 words with kanji, hiragana readings, and reversed cards.',
        noteCount: 10,
        cardCount: 20,
      },
      {
        id: 'academic-english-vocab',
        name: 'Academic English Vocabulary',
        category: 'languages',
        badgeClass: ENGLISH_BADGE_CLASS,
        description: 'High-utility academic words for research papers and IELTS reading.',
        noteCount: 10,
        cardCount: 10,
      },
      {
        id: 'medical-anatomy-vocab',
        name: 'Medical & Anatomy Essentials',
        category: 'medicine',
        badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8] dark:text-[#CDBEFD]',
        description:
          'Core anatomical directions, cranial nerves, and clinical terminology.',
        noteCount: 10,
        cardCount: 10,
      },
      {
        id: 'algorithms-data-structures',
        name: 'Algorithms & Data Structures',
        category: 'cs',
        badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
        description:
          'Key Big-O complexities and core concepts for classic data structures.',
        noteCount: 8,
        cardCount: 8,
      },
    ],
  }

export function getStarterDeckCatalog(locale: Locale): readonly StarterDeckMeta[] {
  return STARTER_DECK_CATALOG_BY_LOCALE[locale]
}

export function countStarterCards(deck: StarterDeckMeta | StarterDeckTemplate): number {
  if ('notes' in deck) {
    return deck.notes.reduce(
      (sum, note) => sum + (note.type === 'basic-reversed' ? 2 : 1),
      0,
    )
  }
  return deck.cardCount
}

type DeckNotesLoader = (locale: Locale) => Promise<readonly CreateDeckNoteInput[]>

const deckNotesCache = new Map<string, Promise<readonly CreateDeckNoteInput[]>>()

async function loadCoreNotes(
  id: string,
  locale: Locale,
): Promise<readonly CreateDeckNoteInput[]> {
  const mod = await import('./starter-decks/core')
  const entry = mod.CORE_STARTER_NOTES[id]
  if (!entry) throw new Error(`Unknown starter deck: ${id}`)
  return entry[locale]
}

const DECK_NOTE_LOADERS: Record<string, DeckNotesLoader> = {
  tutorial: async (locale) => getTutorialDeck(locale).notes,
  'vocab-business': async (locale) =>
    (await import('./starter-decks/vocab-business')).getBusinessVocabNotes(locale),
  'vocab-developer': async (locale) =>
    (await import('./starter-decks/vocab-developer')).getDeveloperVocabNotes(locale),
  'vocab-marketing': async (locale) =>
    (await import('./starter-decks/vocab-marketing')).getMarketingVocabNotes(locale),
  'vocab-product-ux': async (locale) =>
    (await import('./starter-decks/vocab-product-ux')).getProductUxVocabNotes(locale),
  'vocab-data-analytics': async (locale) =>
    (await import('./starter-decks/vocab-data-analytics')).getDataAnalyticsVocabNotes(
      locale,
    ),
  'vocab-finance-startup': async (locale) =>
    (await import('./starter-decks/vocab-finance-startup')).getFinanceStartupVocabNotes(
      locale,
    ),
  'vocab-toeic': async (locale) =>
    (await import('./starter-decks/vocab-toeic')).getToeicVocabNotes(locale),
  'jlpt-n5-basics': (locale) => loadCoreNotes('jlpt-n5-basics', locale),
  'academic-english-vocab': (locale) => loadCoreNotes('academic-english-vocab', locale),
  'medical-anatomy-vocab': (locale) => loadCoreNotes('medical-anatomy-vocab', locale),
  'algorithms-data-structures': (locale) =>
    loadCoreNotes('algorithms-data-structures', locale),
}

/** Lazily loads localized notes for a single starter deck, caching the result in memory. */
export function loadStarterDeckNotes(
  id: string,
  locale: Locale,
): Promise<readonly CreateDeckNoteInput[]> {
  const cacheKey = `${locale}:${id}`
  const cached = deckNotesCache.get(cacheKey)
  if (cached) return cached

  const loader = DECK_NOTE_LOADERS[id]
  if (!loader) {
    return Promise.reject(new Error(`Unknown starter deck: ${id}`))
  }

  const pending = loader(locale).catch((err: unknown) => {
    deckNotesCache.delete(cacheKey)
    throw err
  })
  deckNotesCache.set(cacheKey, pending)
  return pending
}

/** Loads a complete starter deck template (metadata + notes) on demand. */
export async function loadStarterDeck(
  id: string,
  locale: Locale,
): Promise<StarterDeckTemplate> {
  const meta = getStarterDeckCatalog(locale).find((item) => item.id === id)
  if (!meta) throw new Error(`Unknown starter deck: ${id}`)
  const notes = await loadStarterDeckNotes(id, locale)
  return { ...meta, notes }
}

/** Loads every starter deck template for a locale (primarily for verification and tests). */
export async function loadAllStarterDecks(
  locale: Locale,
): Promise<readonly StarterDeckTemplate[]> {
  const catalog = getStarterDeckCatalog(locale)
  return Promise.all(catalog.map((meta) => loadStarterDeck(meta.id, locale)))
}

/** Lazily loads a starter deck's notes and installs the deck into IndexedDB atomically. */
export async function installStarterDeckByMeta(
  meta: StarterDeckMeta,
  locale: Locale,
  now = Date.now(),
  database?: EbbflowDB,
) {
  const notes = await loadStarterDeckNotes(meta.id, locale)
  return installStarterDeck({ ...meta, notes }, now, database)
}
