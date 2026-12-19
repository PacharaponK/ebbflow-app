import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, HardDriveDownload } from 'lucide-react'
import { useRef } from 'react'
import { useT } from '@/lib/i18n'
import { cleanUnusedMedia } from '@/lib/media'
import { toast } from '@/lib/toast'
import { secondaryButton, panelClass } from '@/features/app-shell/styles'
import { Seo } from '@/components/Seo'
import { db } from '@/db/db'
import { AnkiImportSection } from './AnkiImportSection'
import { BackupSection } from './BackupSection'
import { CsvExportSection } from './CsvExportSection'
import { CsvImportSection } from './CsvImportSection'

/** Bring cards in (a backup, a CSV file, an Anki deck), export them as CSV and back them up. */
export function ImportPage() {
  const { locale, t } = useT()
  const backupHeadingRef = useRef<HTMLHeadingElement>(null)
  const hasData = useLiveQuery(
    async () =>
      (await db.decks.filter((deck) => deck.deletedAt === undefined).count()) > 0,
    [],
    false,
  )

  function jumpToBackup() {
    backupHeadingRef.current?.scrollIntoView?.({ behavior: 'auto', block: 'start' })
    backupHeadingRef.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <Seo
        title={t('นำเข้าและสำรองข้อมูล', 'Import & Backup')}
        description={t(
          'นำเข้าการ์ดจากไฟล์ และสำรองข้อมูลของคุณ',
          'Import cards from files and back up your collection',
        )}
        locale={locale}
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-5 sm:px-10 sm:py-10">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          {t('นำเข้าและสำรองข้อมูล', 'Import & Backup')}
        </h1>

        <nav
          aria-label={t('ทางลัดไปยังส่วนสำรองข้อมูล', 'Shortcut to backup section')}
          className="mt-4 flex flex-col items-start gap-3 rounded-2xl bg-muted p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <HardDriveDownload
                className="size-4 shrink-0 text-foreground"
                aria-hidden="true"
              />
              {t(
                'ต้องการสำรองหรือกู้คืนข้อมูลทั้งคลัง?',
                'Need to back up or restore your whole collection?',
              )}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t(
                'ไฟล์ JSON เก็บสำรับ รูปภาพ เสียง การตั้งค่า FSRS และประวัติการทบทวน ต่างจาก CSV ที่เก็บเฉพาะข้อความและแท็กพร้อมชื่อสำรับ',
                'JSON includes decks, images, audio, FSRS settings and review history. CSV contains note text, tags and deck names.',
              )}
            </p>
          </div>
          <a
            href="#backup"
            onClick={(event) => {
              event.preventDefault()
              jumpToBackup()
            }}
            className={secondaryButton}
          >
            <ArrowDown className="size-4" aria-hidden="true" />
            {t('ไปที่สำรองและกู้คืนข้อมูล', 'Jump to backup & restore')}
          </a>
        </nav>

        <div className="mt-4 flex flex-col gap-4 sm:gap-6">
          <AnkiImportSection />
          <CsvImportSection />
          <CsvExportSection />
          <BackupSection hasData={hasData} headingRef={backupHeadingRef} />
          <section className={panelClass}>
            <h2 className="font-display text-2xl font-bold">
              {t('รูปภาพและเสียงที่ไม่ได้ใช้', 'Unused images & audio')}
            </h2>
            <p className="my-3 text-sm">
              {t(
                'บันทึกโน้ตที่กำลังแก้ไขในทุกแท็บก่อนลบไฟล์ออกจากเครื่องนี้',
                'Save any notes being edited in other tabs before removing unused media from this device.',
              )}
            </p>
            <button
              className={secondaryButton}
              onClick={async () => {
                if (
                  !window.confirm(
                    t(
                      'ลบไฟล์ที่ไม่มีโน้ตใช้อยู่หรือไม่? การลบไฟล์นี้เลิกทำไม่ได้',
                      'Delete files not used by any note? This cannot be undone.',
                    ),
                  )
                )
                  return
                try {
                  const removed = await cleanUnusedMedia()
                  toast.success(
                    t(
                      `ลบแล้ว ${removed} ไฟล์`,
                      `Removed ${removed} ${removed === 1 ? 'file' : 'files'}`,
                    ),
                  )
                } catch {
                  toast.error(t('ลบไฟล์ไม่สำเร็จ', 'Could not delete unused files'))
                }
              }}
            >
              {t('ลบไฟล์ที่ไม่ได้ใช้', 'Delete unused files')}
            </button>
          </section>
        </div>
      </section>
    </>
  )
}
