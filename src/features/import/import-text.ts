import { getLocale, type Locale, tx } from '@/lib/i18n'
import type { ImportResult } from '@/lib/import/collection'

export function errorMessage(error: unknown, locale: Locale = getLocale()): string {
  return error instanceof Error
    ? error.message
    : tx(locale, 'เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.')
}

/** "เพิ่ม 2 สำรับ · 30 การ์ด · อัปเดต 3 การ์ด · ประวัติ 12 ครั้ง", for the toast after an import. */
export function describeResult(
  result: ImportResult,
  locale: Locale = getLocale(),
): string {
  const parts: string[] = []
  if (result.decks.added > 0)
    parts.push(
      tx(
        locale,
        `${result.decks.added} สำรับ`,
        `${result.decks.added} ${result.decks.added === 1 ? 'deck' : 'decks'}`,
      ),
    )
  if (result.cards.added > 0)
    parts.push(
      tx(
        locale,
        `${result.cards.added} การ์ด`,
        `${result.cards.added} ${result.cards.added === 1 ? 'card' : 'cards'}`,
      ),
    )
  const added =
    parts.length > 0
      ? [tx(locale, `เพิ่ม ${parts.join(' · ')}`, `Added ${parts.join(' · ')}`)]
      : []
  const updatedCount = Math.max(result.cards.updated, result.notes.updated)
  const updated =
    result.cards.updated + result.notes.updated > 0
      ? [
          tx(
            locale,
            `อัปเดต ${updatedCount} รายการ`,
            `Updated ${updatedCount} ${updatedCount === 1 ? 'item' : 'items'}`,
          ),
        ]
      : []
  const logs =
    result.reviewLogs > 0
      ? [
          tx(
            locale,
            `ประวัติการทบทวน ${result.reviewLogs} ครั้ง`,
            `${result.reviewLogs} ${result.reviewLogs === 1 ? 'review' : 'reviews'}`,
          ),
        ]
      : []
  const all = [
    ...added,
    ...updated,
    ...logs,
    ...mediaText(result.media - result.sounds, result.sounds, locale),
  ]
  return all.length > 0
    ? all.join(' · ')
    : tx(
        locale,
        'ไม่มีอะไรใหม่ ข้อมูลในไฟล์มีอยู่แล้วทั้งหมด',
        'Nothing new — everything in this file is already here.',
      )
}

/** "รูปภาพ 2 รูป", "เสียง 3 ไฟล์": the parts that are not zero. */
export function mediaText(
  images: number,
  sounds: number,
  locale: Locale = getLocale(),
): string[] {
  return [
    ...(images > 0
      ? [
          tx(
            locale,
            `รูปภาพ ${images} รูป`,
            `${images} ${images === 1 ? 'image' : 'images'}`,
          ),
        ]
      : []),
    ...(sounds > 0
      ? [
          tx(
            locale,
            `เสียง ${sounds} ไฟล์`,
            `${sounds} ${sounds === 1 ? 'audio file' : 'audio files'}`,
          ),
        ]
      : []),
  ]
}
