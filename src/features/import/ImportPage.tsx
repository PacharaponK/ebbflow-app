import { useLiveQuery } from 'dexie-react-hooks'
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
  const hasData = useLiveQuery(
    async () =>
      (await db.decks.filter((deck) => deck.deletedAt === undefined).count()) > 0,
    [],
    false,
  )

  return (
    <>
      <Seo
        title="นำเข้าและสำรองข้อมูล"
        description="นำเข้าการ์ดจากไฟล์ และสำรองข้อมูลของคุณ"
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
          นำเข้าและสำรองข้อมูล
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          นำการ์ดจากไฟล์สำรอง ไฟล์ CSV หรือสำรับของ Anki เข้ามาใช้ใน Ebbflow ส่งออกการ์ดเป็นไฟล์ CSV
          และสำรองข้อมูลทั้งหมดเก็บไว้
        </p>
        <div className="mt-8 flex flex-col gap-6">
          <AnkiImportSection />
          <CsvImportSection />
          <CsvExportSection />
          <BackupSection hasData={hasData} />
          <section className={panelClass}>
            <h2 className="font-display text-2xl font-bold">รูปภาพและเสียงที่ไม่ได้ใช้</h2>
            <p className="my-3 text-sm">บันทึกโน้ตที่กำลังแก้ไขในทุกแท็บก่อนลบไฟล์ออกจากเครื่องนี้</p>
            <button
              className={secondaryButton}
              onClick={async () => {
                if (!window.confirm('ลบไฟล์ที่ไม่มีโน้ตใช้อยู่หรือไม่? การลบไฟล์นี้เลิกทำไม่ได้')) return
                try {
                  toast.success(`ลบแล้ว ${await cleanUnusedMedia()} ไฟล์`)
                } catch {
                  toast.error('ลบไฟล์ไม่สำเร็จ')
                }
              }}
            >
              ลบไฟล์ที่ไม่ได้ใช้
            </button>
          </section>
        </div>
      </section>
    </>
  )
}
