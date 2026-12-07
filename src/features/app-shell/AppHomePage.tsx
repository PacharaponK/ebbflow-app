import { Link } from 'react-router'
import { Seo } from '@/components/Seo'

const STATUS_PILLS = [
  { label: 'ตัวจัดตาราง FSRS-6', pillClass: 'bg-[#A78BFA]/20 text-[#5B35B8]' },
  { label: 'เก็บข้อมูลในเบราว์เซอร์นี้', pillClass: 'bg-[#35C98E]/20 text-[#19724B]' },
  { label: 'ใช้งานออฟไลน์ได้', pillClass: 'bg-[#F5A63B]/20 text-[#9A5706]' },
] as const

export function AppHomePage() {
  return (
    <>
      <Seo title="สำรับการ์ด" description="สำรับแฟลชการ์ด Ebbflow ของคุณ" noindex />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-6 py-14 sm:px-10 sm:py-20">
        <div className="animate-section-in">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground">
            พื้นที่ทำงานแบบ Local-first · IndexedDB
          </p>
          <h1 className="mt-2 font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
            สำรับการ์ด
          </h1>
        </div>

        <div
          className="animate-section-in mt-8 rounded-[24px] border border-border bg-card p-8 transition-transform duration-200 ease-out hover:-translate-y-0.5 sm:p-10"
          style={{ animationDelay: '80ms' }}
        >
          <div className="flex flex-wrap gap-2">
            {STATUS_PILLS.map((pill) => (
              <span
                key={pill.label}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${pill.pillClass}`}
              >
                {pill.label}
              </span>
            ))}
          </div>

          <h2 className="mt-6 font-display text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-3xl">
            คลังแฟลชการ์ดของคุณอยู่ที่นี่
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
            ระบบจัดการสำรับ การ์ด และเซสชันทบทวนด้วย FSRS กำลังจะมาใน Phase 1
            ทุกสิ่งที่คุณสร้างจะถูกจัดเก็บไว้ในเบราว์เซอร์เครื่องนี้โดยไม่ต้องสมัครบัญชี
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/how-fsrs-works"
              className="inline-flex items-center justify-center rounded-full bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[#edd3c1]"
            >
              การทำงานของ FSRS
            </Link>
            <Link
              to="/"
              className="text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
            >
              กลับหน้าหลัก
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
