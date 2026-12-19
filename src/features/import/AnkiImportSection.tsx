import { Upload } from 'lucide-react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { ghostButton, panelClass, primaryButton } from '@/features/app-shell/styles'
import { requestPersistentStorage } from '@/lib/backup'
import { displayDeckName } from '@/lib/deck-tree'
import { useT } from '@/lib/i18n'
import type { AnkiImport } from '@/lib/import/apkg'
import { writeBundle } from '@/lib/import/collection'
import { readAnkiFile } from '@/lib/import/read-anki-file'
import { toast } from '@/lib/toast'
import { FilePicker } from './FilePicker'
import { describeResult, errorMessage, mediaText } from './import-text'

/** Import an Anki deck (.apkg) with its cards, review history and images, sounds. */
export function AnkiImportSection() {
  const { locale, t } = useT()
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
      toast.error(errorMessage(err, locale))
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
      toast.success(
        t('นำเข้าสำรับจาก Anki แล้ว', 'Imported Anki deck'),
        describeResult(result, locale),
        {
          durationMs: 10_000,
          ...(target && {
            action: {
              label: t('เปิดสำรับ', 'Open deck'),
              onClick: () => navigate(`/app/decks/${target}`),
            },
          }),
        },
      )
    } catch (err) {
      toast.error(errorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  const summary = loaded?.result.summary
  return (
    <section aria-labelledby={headingId} className={panelClass}>
      <h2 id={headingId} className="font-display text-2xl font-bold tracking-tight">
        {t('นำเข้าสำรับจาก Anki', 'Import Anki deck')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t(
          'ไฟล์ .apkg จาก Anki หรือสำรับที่แชร์บน AnkiWeb นำเข้าได้ทั้งการ์ด รูปภาพ เสียง และประวัติการทบทวน การ์ดที่เคยทบทวนแล้วจะทบทวนต่อตามกำหนดเดิม',
          'Import .apkg files from Anki or AnkiWeb with cards, images, audio, and review history. Already-reviewed cards keep their schedule.',
        )}
      </p>
      <div className="mt-5">
        <FilePicker
          label={t('เลือกไฟล์ .apkg', 'Choose .apkg file')}
          accept=".apkg,.colpkg"
          disabled={busy || reading !== null}
          onPick={(file) => void handlePick(file)}
        />
      </div>

      <div aria-live="polite">
        {reading && (
          <p className="mt-4 text-sm font-medium text-muted-foreground">
            {t(`กำลังอ่าน ${reading}…`, `Reading ${reading}…`)}
          </p>
        )}
      </div>

      {loaded && summary && (
        <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-border bg-background/60 p-4 sm:p-5">
          <div>
            <p className="font-semibold break-all">{loaded.fileName}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {[
                t(
                  `${summary.notes} โน้ต`,
                  `${summary.notes} ${summary.notes === 1 ? 'note' : 'notes'}`,
                ),
                t(
                  `${summary.cards} การ์ด`,
                  `${summary.cards} ${summary.cards === 1 ? 'card' : 'cards'}`,
                ),
                summary.reviews > 0
                  ? t(
                      `ประวัติการทบทวน ${summary.reviews} ครั้ง`,
                      `${summary.reviews} ${summary.reviews === 1 ? 'review' : 'reviews'}`,
                    )
                  : null,
                ...mediaText(summary.images, summary.sounds, locale),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>

          {summary.deckNames.length > 0 && (
            <div>
              <p className="text-sm font-semibold">{t('สำรับ', 'Decks')}</p>
              <ul
                className="mt-1 flex flex-wrap gap-1.5"
                aria-label={t('สำรับในไฟล์', 'Decks in file')}
              >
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
                {t(
                  'ถ้ามีสำรับชื่อเดียวกันอยู่แล้ว การ์ดจะถูกเพิ่มเข้าไปในสำรับนั้น การ์ดที่เคยนำเข้าแล้วจะไม่ซ้ำ',
                  'Cards are added into any existing deck with the same name. Previously imported cards are not duplicated.',
                )}
              </p>
            </div>
          )}

          {(summary.scheduledCards > 0 ||
            summary.skippedNotes > 0 ||
            summary.missingSounds > 0) && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
              {summary.scheduledCards > 0 && (
                <li>
                  {t(
                    `การ์ด ${summary.scheduledCards} ใบเคยทบทวนแล้ว จะทบทวนต่อตามกำหนดเดิม`,
                    `${summary.scheduledCards} ${summary.scheduledCards === 1 ? 'card was' : 'cards were'} already reviewed and will continue on schedule`,
                  )}
                  {summary.estimatedCards > 0 &&
                    t(
                      ` (${summary.estimatedCards} ใบไม่มีประวัติครบ จึงประมาณความจำจากช่วงห่างเดิม)`,
                      ` (${summary.estimatedCards} lacked full history, so memory was estimated from the existing interval)`,
                    )}
                </li>
              )}
              {summary.missingSounds > 0 && (
                <li>
                  {t(
                    `${summary.missingSounds} โน้ตมีเสียงที่ไม่อยู่ในไฟล์หรือใหญ่เกินไป จึงนำเสียงนั้นออก`,
                    `${summary.missingSounds} ${summary.missingSounds === 1 ? 'note references' : 'notes reference'} audio that is missing or too large, so those clips were omitted`,
                  )}
                </li>
              )}
              {summary.skippedNotes > 0 && (
                <li>
                  {t(
                    `ข้าม ${summary.skippedNotes} โน้ตที่นำเข้าไม่ได้ เช่น ไม่มีข้อความด้านหน้า หรือเป็นการ์ดบังส่วนของรูปภาพ`,
                    `Skipped ${summary.skippedNotes} unsupported ${summary.skippedNotes === 1 ? 'note' : 'notes'} (e.g. empty front or image occlusion)`,
                  )}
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
              {busy
                ? t('กำลังนำเข้า…', 'Importing…')
                : t(
                    `นำเข้า ${summary.notes} โน้ต`,
                    `Import ${summary.notes} ${summary.notes === 1 ? 'note' : 'notes'}`,
                  )}
            </button>
            <button type="button" className={ghostButton} onClick={() => setLoaded(null)}>
              {t('ยกเลิก', 'Cancel')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
