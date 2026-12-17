import type { ImportResult } from '@/lib/import/collection'

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

/** "เพิ่ม 2 สำรับ · 30 การ์ด · อัปเดต 3 การ์ด · ประวัติ 12 ครั้ง", for the toast after an import. */
export function describeResult(result: ImportResult): string {
  const parts: string[] = []
  if (result.decks.added > 0) parts.push(`${result.decks.added} สำรับ`)
  if (result.cards.added > 0) parts.push(`${result.cards.added} การ์ด`)
  const added = parts.length > 0 ? [`เพิ่ม ${parts.join(' · ')}`] : []
  const updated =
    result.cards.updated + result.notes.updated > 0
      ? [`อัปเดต ${Math.max(result.cards.updated, result.notes.updated)} รายการ`]
      : []
  const logs = result.reviewLogs > 0 ? [`ประวัติการทบทวน ${result.reviewLogs} ครั้ง`] : []
  const all = [
    ...added,
    ...updated,
    ...logs,
    ...mediaText(result.media - result.sounds, result.sounds),
  ]
  return all.length > 0 ? all.join(' · ') : 'ไม่มีอะไรใหม่ ข้อมูลในไฟล์มีอยู่แล้วทั้งหมด'
}

/** "รูปภาพ 2 รูป", "เสียง 3 ไฟล์": the parts that are not zero. */
export function mediaText(images: number, sounds: number): string[] {
  return [
    ...(images > 0 ? [`รูปภาพ ${images} รูป`] : []),
    ...(sounds > 0 ? [`เสียง ${sounds} ไฟล์`] : []),
  ]
}
