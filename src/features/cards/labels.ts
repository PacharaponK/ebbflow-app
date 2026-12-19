import type { Rating } from '@/db/types'
import type { Locale } from '@/lib/i18n'
import type { ReviewKind } from '@/lib/stats'

/** The answer buttons' names, as the review screen shows them. */
export const RATING_NAMES_BY_LOCALE: Record<Locale, Record<Rating, string>> = {
  th: {
    1: 'อีกครั้ง',
    2: 'ยาก',
    3: 'ดี',
    4: 'ง่าย',
  },
  en: {
    1: 'Again',
    2: 'Hard',
    3: 'Good',
    4: 'Easy',
  },
}

export const RATING_NAMES: Record<Rating, string> = RATING_NAMES_BY_LOCALE.th

/** Where a card stood when it was answered. */
export const KIND_NAMES_BY_LOCALE: Record<Locale, Record<ReviewKind, string>> = {
  th: {
    new: 'ใหม่',
    learning: 'กำลังเรียน',
    review: 'ทบทวน',
    relearning: 'เรียนซ้ำ',
  },
  en: {
    new: 'New',
    learning: 'Learning',
    review: 'Review',
    relearning: 'Relearning',
  },
}

export const KIND_NAMES: Record<ReviewKind, string> = KIND_NAMES_BY_LOCALE.th
