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

export const RATING_COLORS: Record<Rating, string> = {
  1: 'border-state-relearn/40 hover:bg-state-relearn/10 text-state-relearn-ink',
  2: 'border-state-learn/50 hover:bg-state-learn/10 text-state-learn-ink',
  3: 'border-state-review/50 hover:bg-state-review/10 text-state-review-ink',
  4: 'border-state-new/40 hover:bg-state-new/10 text-state-new-ink',
}

export const RATING_HINTS: Record<Locale, Record<Rating, string>> = {
  th: { 1: 'จำไม่ได้', 2: 'ถูกแต่ช้า', 3: 'จำได้', 4: 'ตอบทันที' },
  en: { 1: 'Forgot', 2: 'Slow', 3: 'Got it', 4: 'Instant' },
}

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
