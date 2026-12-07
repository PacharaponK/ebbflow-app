import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <>
      <Seo title="ไม่พบหน้านี้" description="ไม่พบหน้าที่คุณกำลังค้นหาในระบบของ Ebbflow" noindex />
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-6 py-24">
        <p className="font-mono text-sm text-brand">404</p>
        <h1 className="font-display text-4xl leading-tight font-bold tracking-tight">
          ไม่พบหน้านี้
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          หน้านี้อาจถูกลบ ย้ายที่อยู่ หรือไม่เคยมีอยู่จริง ลองตรวจสอบลิงก์อีกครั้ง หรือกลับไปยังหน้าหลัก
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild className="rounded-full px-6">
            <Link to="/">กลับหน้าหลัก</Link>
          </Button>
          <Button asChild variant="secondary" className="rounded-full px-6">
            <Link to="/how-fsrs-works">การทำงานของ FSRS</Link>
          </Button>
        </div>
      </section>
    </>
  )
}
