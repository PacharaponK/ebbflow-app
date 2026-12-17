import type { Rating } from '@/db/types'
import type { ReviewKind } from '@/lib/stats'

/** The answer buttons' names, as the review screen shows them. */
export const RATING_NAMES: Record<Rating, string> = {
  1: 'อีกครั้ง',
  2: 'ยาก',
  3: 'ดี',
  4: 'ง่าย',
}

/** Where a card stood when it was answered. */
export const KIND_NAMES: Record<ReviewKind, string> = {
  new: 'ใหม่',
  learning: 'กำลังเรียน',
  review: 'ทบทวน',
  relearning: 'เรียนซ้ำ',
}
