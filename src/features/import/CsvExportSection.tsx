import { useLiveQuery } from 'dexie-react-hooks'
import { Download } from 'lucide-react'
import { useId, useState } from 'react'
import { db } from '@/db/db'
import {
  fieldClass,
  labelClass,
  panelClass,
  secondaryButton,
} from '@/features/app-shell/styles'
import { displayDeckName } from '@/lib/deck-tree'
import { downloadFile } from '@/lib/download'
import { buildCsv } from '@/lib/export/csv'
import { toast } from '@/lib/toast'
import { errorMessage } from './import-text'

const ALL = ''

/** Characters file names cannot hold on some systems. */
const fileNamePart = (name: string) => name.replace(/[\\/:*?"<>|\s]+/g, '-')

/** Save the cards of one deck, or all of them, as a CSV file. */
export function CsvExportSection() {
  const headingId = useId()
  const decks = useLiveQuery(
    async () =>
      (await db.decks.filter((deck) => deck.deletedAt === undefined).toArray()).toSorted(
        (a, b) => a.name.localeCompare(b.name),
      ),
    [],
  )
  const [deckId, setDeckId] = useState(ALL)
  const [html, setHtml] = useState(false)
  const [busy, setBusy] = useState(false)
  const chosen = decks?.find((deck) => deck.id === deckId)

  async function handleExport() {
    setBusy(true)
    try {
      const [notes, allDecks] = await Promise.all([
        db.notes.toArray(),
        db.decks.toArray(),
      ])
      const { text, count } = buildCsv(notes, allDecks, {
        deckId: chosen?.id,
        html,
      })
      if (count === 0) {
        toast.error('ยังไม่มีการ์ดให้ส่งออก')
        return
      }
      const date = new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD, local time
      const scope = chosen ? fileNamePart(chosen.name.replaceAll('::', '-')) : 'cards'
      downloadFile(
        new Blob([text], { type: 'text/csv;charset=utf-8' }),
        `ebbflow-${scope}-${date}.csv`,
      )
      toast.success('ดาวน์โหลดไฟล์ CSV แล้ว', `${count} โน้ต`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const hasDecks = (decks?.length ?? 0) > 0

  return (
    <section aria-labelledby={headingId} className={panelClass}>
      <h2 id={headingId} className="font-display text-2xl font-bold tracking-tight">
        ส่งออกการ์ดเป็น CSV
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        เปิดดูหรือแก้ใน Excel หรือ Google Sheets หรือนำไปใช้ในแอปอื่น ไฟล์มีด้านหน้า ด้านหลัง แท็ก
        และสำรับของแต่ละโน้ต แต่ไม่มีรูปภาพ เสียง และประวัติการทบทวน ถ้าต้องการเก็บทุกอย่าง
        ให้ใช้การสำรองข้อมูล
      </p>

      {decks?.length === 0 && (
        <p className="mt-3">ยังไม่มีการ์ดให้ส่งออก สร้างสำรับหรือนำเข้าการ์ดก่อน</p>
      )}
      <div className="mt-5 flex flex-col gap-4 sm:max-w-md">
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>สำรับ</span>
          <select
            className={fieldClass}
            value={deckId}
            disabled={!hasDecks}
            onChange={(event) => setDeckId(event.target.value)}
          >
            <option value={ALL}>ทุกสำรับ</option>
            {decks?.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {displayDeckName(deck.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-start gap-2.5 text-sm font-medium">
          <input
            type="checkbox"
            checked={html}
            onChange={(event) => setHtml(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            เก็บตัวหนา ตัวเอียง และรูปแบบอื่นของข้อความไว้
            <span className="block text-xs font-normal text-muted-foreground">
              เหมาะกับการนำเข้า Anki หรือนำกลับเข้ามาที่นี่ ไม่เหมาะกับการเปิดใน Excel
            </span>
          </span>
        </label>
      </div>

      <button
        type="button"
        className={`${secondaryButton} mt-5`}
        disabled={!hasDecks || busy}
        onClick={() => void handleExport()}
      >
        <Download aria-hidden="true" className="size-4" />
        ดาวน์โหลดไฟล์ CSV
      </button>
    </section>
  )
}
