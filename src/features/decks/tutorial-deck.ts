import type { EbbflowDB } from '@/db/db'
import { createDeckWithNotes } from '@/db/repositories'
import type { Locale } from '@/lib/i18n'
import type { StarterDeckTemplate } from './starter-decks/types'

/**
 * The 5-card interactive tutorial deck, kept separate from the full starter catalog so
 * opening `/app` (DeckListPage) never pulls in heavy vocabulary packs.
 */
export const TUTORIAL_DECK_BY_LOCALE: Record<Locale, StarterDeckTemplate> = {
  th: {
    id: 'tutorial',
    name: 'รู้จัก Ebbflow ใน 5 ใบ',
    category: 'start',
    badgeClass: 'bg-secondary text-secondary-foreground',
    description: 'ลองตอบ พลิกการ์ด และเลือกคะแนนเพื่อฝึกทบทวนครั้งแรก',
    noteCount: 5,
    cardCount: 5,
    notes: [
      {
        type: 'basic',
        front: 'ลองนึกคำตอบก่อน แล้วกด “แสดงคำตอบ” หรือ Space — 2 + 3 เท่ากับเท่าไร?',
        back: '5 ถ้านึกออกทันที เลือก “ง่าย” ถ้าจำได้ตามปกติ เลือก “ดี”',
      },
      {
        type: 'basic',
        front: 'ถ้านึกคำตอบไม่ออก ควรเลือกคะแนนไหน?',
        back: 'เลือก “อีกครั้ง” เพื่อฝึกซ้ำ ส่วน “ยาก” ใช้เมื่อจำได้แต่ต้องคิดนาน',
      },
      {
        type: 'basic',
        front: 'ใช้แป้นพิมพ์เลือกคะแนนได้อย่างไร?',
        back: 'หลังดูคำตอบ กด 1 ถึง 4 ตามลำดับปุ่มจากซ้ายไปขวา',
      },
      {
        type: 'basic',
        front: 'ต้องตั้งวันทบทวนเองไหม?',
        back: 'ไม่ต้อง Ebbflow ใช้คะแนนแต่ละครั้งคำนวณวันทบทวนให้ กลับมาดูการ์ดที่ถึงกำหนดได้ทุกวัน',
      },
      {
        type: 'basic',
        front: 'พร้อมสร้างการ์ดของตัวเองแล้วหรือยัง?',
        back: 'กลับไปที่ “สำรับการ์ด” เลือก “สร้างสำรับใหม่” แล้วเพิ่มคำถามสั้น ๆ ทีละข้อ อย่าลืมสำรองข้อมูลด้วย',
      },
    ],
  },
  en: {
    id: 'tutorial',
    name: 'Meet Ebbflow in 5 Cards',
    category: 'start',
    badgeClass: 'bg-secondary text-secondary-foreground',
    description: 'Try recalling, flipping cards, and rating memory in your first review.',
    noteCount: 5,
    cardCount: 5,
    notes: [
      {
        type: 'basic',
        front:
          'Think of the answer first, then tap "Show answer" or Space — what is 2 + 3?',
        back: '5. If you knew it effortlessly, choose "Easy". If you recalled it normally, choose "Good".',
      },
      {
        type: 'basic',
        front: 'Which rating should you choose if you could not recall the answer?',
        back: 'Choose "Again" to practise it again soon. Use "Hard" when you remembered after extra effort.',
      },
      {
        type: 'basic',
        front: 'How do you rate cards with a keyboard?',
        back: 'After revealing the answer, press 1 through 4 from left to right (or Space for Good).',
      },
      {
        type: 'basic',
        front: 'Do you have to set review dates yourself?',
        back: 'No. Ebbflow uses FSRS and your ratings to schedule the next review automatically. Come back daily for due cards.',
      },
      {
        type: 'basic',
        front: 'Ready to create your own cards?',
        back: 'Go back to "Decks", choose "New deck", and add short questions one by one. Remember to export a backup periodically.',
      },
    ],
  },
}

export const TUTORIAL_DECK: StarterDeckTemplate = TUTORIAL_DECK_BY_LOCALE.th

export function getTutorialDeck(locale: Locale): StarterDeckTemplate {
  return TUTORIAL_DECK_BY_LOCALE[locale]
}

/** Installs a loaded starter deck template into IndexedDB atomically. */
export async function installStarterDeck(
  template: StarterDeckTemplate,
  now = Date.now(),
  database?: EbbflowDB,
) {
  return createDeckWithNotes(
    {
      name: template.name,
      description: template.description,
      notes: template.notes,
    },
    now,
    database,
  )
}
