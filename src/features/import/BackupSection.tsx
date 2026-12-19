import { Download, RotateCcw } from 'lucide-react'
import { type RefObject, useEffect, useId, useRef, useState } from 'react'
import {
  dangerButton,
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { downloadBackup, requestPersistentStorage } from '@/lib/backup'
import { intlLocale, type Locale, tx, useT } from '@/lib/i18n'
import { type BackupFile, parseBackupFile } from '@/lib/import/backup-file'
import {
  type ImportBundle,
  replaceCollection,
  snapshotCollection,
  writeBundle,
} from '@/lib/import/collection'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { FilePicker } from './FilePicker'
import { describeResult, errorMessage, mediaText } from './import-text'

type Mode = 'merge' | 'replace'

const live = <T extends { deletedAt?: number }>(items: T[]) =>
  items.filter((item) => item.deletedAt === undefined).length

function summary(bundle: ImportBundle, locale: Locale): string {
  const deckCount = live(bundle.decks)
  const noteCount = live(bundle.notes)
  const cardCount = live(bundle.cards)
  const parts = [
    tx(locale, `${deckCount} สำรับ`, `${deckCount} ${deckCount === 1 ? 'deck' : 'decks'}`),
    tx(locale, `${noteCount} โน้ต`, `${noteCount} ${noteCount === 1 ? 'note' : 'notes'}`),
    tx(locale, `${cardCount} การ์ด`, `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`),
  ]
  if (bundle.reviewLogs.length > 0)
    parts.push(
      tx(
        locale,
        `ประวัติการทบทวน ${bundle.reviewLogs.length} ครั้ง`,
        `${bundle.reviewLogs.length} ${bundle.reviewLogs.length === 1 ? 'review' : 'reviews'}`,
      ),
    )
  const sounds = bundle.media.filter((item) => item.mime.startsWith('audio/')).length
  parts.push(...mediaText(bundle.media.length - sounds, sounds, locale))
  return parts.join(' · ')
}

/** Back up to a file, and restore from one: merged in, or in place of everything. */
export function BackupSection({
  hasData,
  headingRef,
}: {
  hasData: boolean
  headingRef?: RefObject<HTMLHeadingElement | null>
}) {
  const { locale, t } = useT()
  const headingId = useId()
  const [exporting, setExporting] = useState(false)
  const [file, setFile] = useState<{ name: string; backup: BackupFile } | null>(null)
  const [mode, setMode] = useState<Mode>('merge')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const restoreRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  async function handleExport() {
    setExporting(true)
    try {
      const { deckCount, cardCount } = await downloadBackup()
      toast.success(
        t('ดาวน์โหลดไฟล์สำรองข้อมูลแล้ว', 'Backup downloaded'),
        t(
          `${deckCount} สำรับ · ${cardCount} การ์ด`,
          `${deckCount} ${deckCount === 1 ? 'deck' : 'decks'} · ${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`,
        ),
      )
    } catch (err) {
      toast.error(errorMessage(err, locale))
    } finally {
      setExporting(false)
    }
  }

  async function handlePick(picked: File) {
    try {
      const backup = parseBackupFile(await picked.text())
      setFile({ name: picked.name, backup })
      setMode('merge')
      setConfirming(false)
    } catch (err) {
      setFile(null)
      toast.error(errorMessage(err, locale))
    }
  }

  async function handleRestore() {
    if (!file || busy) return
    if (mode === 'replace' && hasData && !confirming) {
      setConfirming(true)
      return
    }
    setBusy(true)
    try {
      // Kept in memory so the restore can be undone from the toast.
      const before = await snapshotCollection()
      const result =
        mode === 'replace'
          ? await replaceCollection(file.backup.bundle)
          : await writeBundle(file.backup.bundle)
      void requestPersistentStorage()
      setFile(null)
      setConfirming(false)
      toast.success(
        mode === 'replace'
          ? t('แทนที่ด้วยข้อมูลจากไฟล์สำรองแล้ว', 'Collection replaced from backup')
          : t('กู้คืนข้อมูลแล้ว', 'Backup restored'),
        describeResult(result, locale),
        {
          durationMs: 10_000,
          action: {
            label: t('เลิกทำ', 'Undo'),
            onClick: async () => {
              await replaceCollection(before)
              toast.info(t('ยกเลิกการกู้คืนแล้ว', 'Restore undone'))
            },
          },
        },
      )
    } catch (err) {
      toast.error(errorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  const exportedAt = file?.backup.exportedAt
  return (
    <section
      id="backup"
      aria-labelledby={headingId}
      className={cn(panelClass, 'scroll-mt-6')}
    >
      <h2
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-6 rounded-sm font-display text-2xl font-bold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {t('สำรองและกู้คืนข้อมูล', 'Backup & restore')}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t(
          'ไฟล์สำรอง JSON เก็บข้อมูลทั้งหมดในเครื่องนี้ครบทุกส่วน ทั้งสำรับ การ์ด รูปภาพ เสียง การตั้งค่า FSRS และประวัติการทบทวน (ต่างจากไฟล์ CSV ที่เก็บเฉพาะข้อความและแท็กของโน้ต) ดาวน์โหลดเก็บไว้เป็นระยะเพื่อใช้กู้คืนหรือย้ายไปใช้ในเครื่องอื่นได้',
          'A JSON backup saves everything on this device — decks, cards, images, audio, FSRS settings, and review history (unlike CSV, which stores text and tags only). Download one regularly to back up or move to another device.',
        )}
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={!hasData || exporting}
          className={secondaryButton}
        >
          <Download className="size-4" aria-hidden="true" />
          {exporting
            ? t('กำลังสำรอง…', 'Backing up…')
            : t('ดาวน์โหลดไฟล์สำรอง', 'Download backup')}
        </button>
        <FilePicker
          label={t('เลือกไฟล์สำรองเพื่อกู้คืน', 'Choose backup to restore')}
          accept=".json,application/json"
          disabled={busy}
          onPick={(picked) => void handlePick(picked)}
        />
      </div>

      {file && (
        <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-border bg-background/60 p-4 sm:p-5">
          <div>
            <p className="font-semibold break-all">{file.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {exportedAt
                ? t(
                    `สำรองเมื่อ ${new Date(exportedAt).toLocaleString(intlLocale(locale), { dateStyle: 'medium', timeStyle: 'short' })} · `,
                    `Backed up ${new Date(exportedAt).toLocaleString(intlLocale(locale), { dateStyle: 'medium', timeStyle: 'short' })} · `,
                  )
                : ''}
              {summary(file.backup.bundle, locale)}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">
              {t('วิธีกู้คืน', 'Restore mode')}
            </legend>
            {(
              [
                [
                  'merge',
                  t('รวมกับข้อมูลเดิม', 'Merge with existing data'),
                  t(
                    'เพิ่มสิ่งที่ยังไม่มี ถ้ามีอยู่แล้วจะเก็บฉบับที่แก้ไขล่าสุด สำรับที่ชื่อซ้ำจะรวมเป็นสำรับเดียว',
                    'Adds missing items and keeps the most recently edited version. Decks with the same name are merged.',
                  ),
                ],
                [
                  'replace',
                  t('แทนที่ข้อมูลทั้งหมด', 'Replace everything'),
                  t(
                    'ลบสำรับ การ์ด และประวัติการทบทวนทั้งหมดในเครื่องนี้ แล้วใช้ข้อมูลจากไฟล์แทน',
                    'Deletes all decks, cards, and review history on this device and replaces them with this backup.',
                  ),
                ],
              ] as const
            ).map(([value, title, hint]) => (
              <div
                key={value}
                className={cn(
                  'rounded-2xl border p-3 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
                  mode === value ? 'border-ring bg-card' : 'border-border',
                )}
              >
                <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
                  <input
                    type="radio"
                    name="restore-mode"
                    value={value}
                    checked={mode === value}
                    aria-describedby={`${headingId}-${value}`}
                    onChange={() => {
                      setMode(value)
                      setConfirming(false)
                    }}
                    className="accent-primary"
                  />
                  {title}
                </label>
                <p
                  id={`${headingId}-${value}`}
                  className="mt-1 pl-7 text-sm text-muted-foreground"
                >
                  {hint}
                </p>
              </div>
            ))}
          </fieldset>

          {confirming ? (
            <div
              role="alertdialog"
              aria-label={t('ยืนยันแทนที่ข้อมูลทั้งหมด', 'Confirm replace all data')}
              className="flex flex-wrap items-center gap-3 rounded-2xl bg-destructive/8 px-4 py-3"
            >
              <p className="text-sm font-medium">
                {t(
                  'ข้อมูลทั้งหมดในเครื่องนี้จะถูกแทนที่ด้วยข้อมูลจากไฟล์',
                  'Everything on this device will be replaced with the contents of this backup.',
                )}{' '}
                {import.meta.env.VITE_SYNC === 'true' &&
                  t(
                    'การซิงก์จะหยุดจนกว่าจะเปิดเพื่อรวมข้อมูลอีกครั้ง',
                    'Sync will pause until you turn it back on to merge.',
                  )}{' '}
                {t('แน่ใจไหม?', 'Are you sure?')}
              </p>
              <button
                type="button"
                className={dangerButton}
                onClick={() => void handleRestore()}
                disabled={busy}
                ref={confirmRef}
              >
                {t('ยืนยันแทนที่', 'Confirm replace')}
              </button>
              <button
                type="button"
                className={ghostButton}
                onClick={() => {
                  setConfirming(false)
                  restoreRef.current?.focus()
                }}
              >
                {t('ยกเลิก', 'Cancel')}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                ref={restoreRef}
                type="button"
                className={primaryButton}
                onClick={() => void handleRestore()}
                disabled={busy}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {busy ? t('กำลังกู้คืน…', 'Restoring…') : t('กู้คืนข้อมูล', 'Restore backup')}
              </button>
              <button type="button" className={ghostButton} onClick={() => setFile(null)}>
                {t('ยกเลิก', 'Cancel')}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
