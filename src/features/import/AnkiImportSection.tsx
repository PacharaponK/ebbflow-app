import { Upload } from 'lucide-react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { ghostButton, panelClass, primaryButton } from '@/features/app-shell/styles'
import { requestPersistentStorage } from '@/lib/backup'
import { displayDeckName } from '@/lib/deck-tree'
import type { AnkiImport } from '@/lib/import/apkg'
import { writeBundle } from '@/lib/import/collection'
import { readAnkiFile } from '@/lib/import/read-anki-file'
import { toast } from '@/lib/toast'
import { FilePicker } from './FilePicker'
import { describeResult, errorMessage, mediaText } from './import-text'

/** Import an Anki deck (.apkg) with its cards, review history and images, sounds. */
export function AnkiImportSection() {
  const headingId = useId()
  const navigate = useNavigate()
  const [reading, setReading] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ fileName: string; result: AnkiImport } | null>(
    null,
  )
  const [busy, setBusy] = useState(false)

  async function handlePick(file: File) {
    setLoaded(null)
    setReading(file.name)
    try {
      setLoaded({ fileName: file.name, result: await readAnkiFile(file) })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setReading(null)
    }
  }

  async function handleImport() {
    if (!loaded || busy) return
    setBusy(true)
    try {
      const { bundle, summary } = loaded.result
      const result = await writeBundle(bundle)
      void requestPersistentStorage()
      const first = bundle.decks.find((deck) => deck.name === summary.deckNames[0])
      const target = first ? result.deckIds.get(first.id) : undefined
      setLoaded(null)
      toast.success('นำเข้าสำรับจาก Anki แล้ว', describeResult(result), {
        durationMs: 10_000,
        ...(target && {
          action: { label: 'เปิดสำรับ', onClick: () => navigate(`/app/decks/${target}`) },
        }),
      })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const summary = loaded?.result.summary
  return (
    <section aria-labelledby={headingId} className={panelClass}>
      <h2 id={headingId} className="font-display text-2xl font-bold tracking-tight">
        นำเข้าสำรับจาก Anki
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        ไฟล์ .apkg จาก Anki หรือสำรับที่แชร์บน AnkiWeb นำเข้าได้ทั้งการ์ด รูปภาพ เสียง และประวัติการทบทวน
        การ์ดที่เคยทบทวนแล้วจะทบทวนต่อตามกำหนดเดิม
      </p>
      <div className="mt-5">
        <FilePicker
          label="เลือกไฟล์ .apkg"
          accept=".apkg,.colpkg"
          disabled={busy || reading !== null}
          onPick={(file) => void handlePick(file)}
        />
      </div>

      <div aria-live="polite">
        {reading && (
          <p className="mt-4 text-sm font-medium text-muted-foreground">
            กำลังอ่าน {reading}…
          </p>
        )}
      </div>

      {loaded && summary && (
        <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-border bg-background/60 p-4 sm:p-5">
          <div>
            <p className="font-semibold break-all">{loaded.fileName}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {[
                `${summary.notes} โน้ต`,
                `${summary.cards} การ์ด`,
                summary.reviews > 0 ? `ประวัติการทบทวน ${summary.reviews} ครั้ง` : null,
                ...mediaText(summary.images, summary.sounds),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>

          {summary.deckNames.length > 0 && (
            <div>
              <p className="text-sm font-semibold">สำรับ</p>
              <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="สำรับในไฟล์">
                {summary.deckNames.map((name) => (
                  <li
                    key={name}
                    className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
                  >
                    {displayDeckName(name)}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                ถ้ามีสำรับชื่อเดียวกันอยู่แล้ว การ์ดจะถูกเพิ่มเข้าไปในสำรับนั้น การ์ดที่เคยนำเข้าแล้วจะไม่ซ้ำ
              </p>
            </div>
          )}

          {(summary.scheduledCards > 0 ||
            summary.skippedNotes > 0 ||
            summary.missingSounds > 0) && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
              {summary.scheduledCards > 0 && (
                <li>
                  การ์ด {summary.scheduledCards} ใบเคยทบทวนแล้ว จะทบทวนต่อตามกำหนดเดิม
                  {summary.estimatedCards > 0 &&
                    ` (${summary.estimatedCards} ใบไม่มีประวัติครบ จึงประมาณความจำจากช่วงห่างเดิม)`}
                </li>
              )}
              {summary.missingSounds > 0 && (
                <li>
                  {summary.missingSounds} โน้ตมีเสียงที่ไม่อยู่ในไฟล์หรือใหญ่เกินไป จึงนำเสียงนั้นออก
                </li>
              )}
              {summary.skippedNotes > 0 && (
                <li>
                  ข้าม {summary.skippedNotes} โน้ตที่นำเข้าไม่ได้ เช่น ไม่มีข้อความด้านหน้า
                  หรือเป็นการ์ดบังส่วนของรูปภาพ
                </li>
              )}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={primaryButton}
              onClick={() => void handleImport()}
              disabled={busy || summary.notes === 0}
            >
              <Upload className="size-4" aria-hidden="true" />
              {busy ? 'กำลังนำเข้า…' : `นำเข้า ${summary.notes} โน้ต`}
            </button>
            <button type="button" className={ghostButton} onClick={() => setLoaded(null)}>
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
