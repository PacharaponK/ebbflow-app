import { useState } from 'react'
import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { SITE } from '@/lib/site'
import {
  faqSchema,
  organizationSchema,
  webApplicationSchema,
  websiteSchema,
} from '@/lib/structured-data'
import { cn } from '@/lib/utils'
import { FAQ } from './faq'
import { ProductDemoCard } from './ProductDemoCard'
import { Reveal } from './Reveal'
import { CtaSideRibbons, HeroRibbonArc } from './RibbonMotif'

type AudienceMode = 'students' | 'lifelong'

const AUDIENCE_COPY: Record<AudienceMode, string> = {
  students:
    'ขับเคลื่อนด้วย FSRS-6 เพื่อคาดการณ์ช่วงเวลาที่คุณกำลังจะลืมการ์ดวิชาสอบ ภาษา หรือกายวิภาคศาสตร์แต่ละใบ และจัดตารางทบทวนให้พอดีก่อนความจำจางหาย',
  lifelong:
    'เก็บคลังคำศัพท์ สูตร และโน้ตความรู้ทางเทคนิคไว้ในเบราว์เซอร์ของคุณไปอีกหลายสิบปี ไม่ต้องสมัครบัญชี ไม่ผูกมัด และไม่เสียเวลาทวนซ้ำโดยเปล่าประโยชน์',
}

const FORMAT_ROW_1 = [
  { label: 'FSRS-6', dotColor: '#3E63DD' },
  { label: 'Anki .apkg', dotColor: null },
  { label: 'CSV / TSV', dotColor: null },
  { label: 'สมการ LaTeX', dotColor: '#A78BFA' },
  { label: 'IndexedDB', dotColor: null },
  { label: 'PWA ออฟไลน์', dotColor: '#35C98E' },
  { label: 'ts-fsrs', dotColor: null },
] as const

const FORMAT_ROW_2 = [
  { label: 'การแพทย์', dotColor: '#F06CA8' },
  { label: 'ภาษา', dotColor: null },
  { label: 'นิติศาสตร์', dotColor: null },
  { label: 'อัลกอริทึม', dotColor: '#F5A63B' },
  { label: 'กายวิภาคศาสตร์', dotColor: null },
  { label: 'การ์ด Cloze', dotColor: null },
] as const

const PRICING_CHECKLIST = [
  'จัดตารางความจำด้วยอัลกอริทึม FSRS-6 และ FSRS-7 เต็มรูปแบบตั้งแต่เริ่มต้น',
  'สร้างสำรับและแฟลชการ์ดได้ไม่จำกัด รองรับรูปภาพ Cloze และสมการ LaTeX',
  'จัดเก็บข้อมูลในเบราว์เซอร์ผ่าน IndexedDB แบบ Local-first ใช้งานออฟไลน์ได้เต็มที่',
  'ปรับจูนพารามิเตอร์ FSRS ให้เข้ากับความจำของคุณโดยประมวลผลในเบราว์เซอร์ทั้งหมด',
  'นำเข้าและส่งออกไฟล์ CSV รวมถึงแพ็กเกจสำรับ Anki .apkg พร้อมประวัติเดิม',
  'ไม่ต้องสมัครบัญชี ไม่มีการติดตามข้อมูล และไม่มีเพย์วอลล์รายเดือน',
] as const

const DECK_QUEUE_ROWS = [
  {
    name: 'ประสาทกายวิภาคศาสตร์',
    due: 'ครบกำหนด 14 ใบ',
    badge: 'bg-[#A78BFA]/20 text-[#5B35B8]',
  },
  {
    name: 'คันจิ JLPT N3',
    due: 'ครบกำหนด 22 ใบ',
    badge: 'bg-[#F06CA8]/20 text-[#9D225C]',
  },
  {
    name: 'อัลกอริทึมกราฟ',
    due: 'ครบกำหนด 6 ใบ',
    badge: 'bg-[#35C98E]/20 text-[#19724B]',
  },
  {
    name: 'กฎหมายรัฐธรรมนูญ',
    due: 'ครบแล้ว 0 ใบ',
    badge: 'bg-[#F3E6D6] text-muted-foreground',
  },
] as const

const FORECAST_DAYS = [
  { day: 'จันทร์', label: '12 ใบ · คันจิ', chip: 'bg-[#F06CA8]/18 text-[#9D225C]' },
  {
    day: 'อังคาร',
    label: '8 ใบ · กายวิภาค',
    chip: 'bg-[#A78BFA]/18 text-[#5B35B8]',
  },
  { day: 'พุธ', label: '4 ใบ · กราฟ', chip: 'bg-[#F5A63B]/20 text-[#9A5706]' },
  { day: 'พฤหัส', label: 'วันเบา · 3 ใบ', chip: 'bg-[#35C98E]/18 text-[#19724B]' },
  { day: 'ศุกร์', label: '10 ใบ · คันจิ', chip: 'bg-[#F06CA8]/18 text-[#9D225C]' },
  { day: 'เสาร์', label: '6 ใบ · กฎหมาย', chip: 'bg-[#3E63DD]/15 text-[#2241A8]' },
] as const

export function LandingPage() {
  const [audience, setAudience] = useState<AudienceMode>('students')

  return (
    <>
      <Seo
        title={SITE.title}
        fullTitle
        description={SITE.description}
        path="/"
        jsonLd={[
          organizationSchema(),
          websiteSchema(),
          webApplicationSchema(),
          faqSchema(FAQ),
        ]}
      />

      {/* 1. ส่วน Hero */}
      <section className="relative pt-44 pb-14 sm:pt-52 sm:pb-20 lg:pt-56">
        <HeroRibbonArc />
        <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-end gap-10 px-6 lg:grid-cols-[1.18fr_0.92fr] lg:gap-16">
          <div className="animate-section-in">
            <h1 className="font-display text-5xl leading-[1.14] font-bold tracking-tight text-balance text-foreground sm:text-7xl lg:text-[80px]">
              จำได้มากขึ้น <span className="block">ทบทวนน้อยลง</span>
            </h1>
          </div>

          <div
            className="animate-section-in flex flex-col items-start gap-5"
            style={{ animationDelay: '90ms' }}
          >
            <fieldset
              aria-label="เลือกมุมมองผู้ใช้งาน"
              className="relative grid w-[332px] min-w-0 grid-cols-2 rounded-full border border-border bg-card p-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-primary transition-transform duration-200 ease-out',
                  audience === 'lifelong' && 'translate-x-full',
                )}
              />
              <button
                type="button"
                aria-pressed={audience === 'students'}
                onClick={() => setAudience('students')}
                className={cn(
                  'relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200',
                  audience === 'students' ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                สำหรับผู้เรียน
              </button>
              <button
                type="button"
                aria-pressed={audience === 'lifelong'}
                onClick={() => setAudience('lifelong')}
                className={cn(
                  'relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200',
                  audience === 'lifelong' ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                สำหรับผู้เรียนรู้ตลอดชีวิต
              </button>
            </fieldset>

            <p className="max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
              {AUDIENCE_COPY[audience]}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/app"
                className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                เปิด Ebbflow
              </Link>
              <Link
                to="/how-fsrs-works"
                className="inline-flex items-center justify-center rounded-full bg-secondary px-7 py-3.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[#edd3c1]"
              >
                การทำงานของ FSRS
              </Link>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-kage-green" />
              <span>FSRS-6 · เก็บข้อมูลในเครื่องและใช้ออฟไลน์ได้ · กำลังพัฒนา</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. การ์ดตัวอย่างผลิตภัณฑ์แบบโต้ตอบ */}
      <section
        id="demo"
        aria-label="ตัวอย่างการใช้งานแบบโต้ตอบ"
        className="mx-auto w-full max-w-[1200px] px-6 pb-20 sm:pb-28"
      >
        <Reveal>
          <ProductDemoCard />
        </Reveal>
      </section>

      {/* 3. แถบรูปแบบไฟล์และสาขาวิชา */}
      <section
        id="formats"
        aria-label="รูปแบบไฟล์ที่รองรับและสาขาวิชา"
        className="mx-auto w-full max-w-[1200px] px-6 py-8 sm:py-12"
      >
        <Reveal>
          <p className="text-center text-xs font-semibold tracking-wide text-muted-foreground">
            ออกแบบเพื่อรูปแบบไฟล์เปิดและการเรียนรู้จริงจัง
          </p>
          <div className="mt-7 flex flex-col items-center gap-5">
            <div className="flex flex-wrap items-center justify-center gap-x-9 gap-y-3">
              {FORMAT_ROW_1.map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-start font-display text-lg font-bold tracking-tight text-foreground/75 transition-colors duration-200 hover:text-foreground sm:text-xl"
                >
                  {item.label}
                  {item.dotColor && (
                    <span
                      aria-hidden="true"
                      className="mt-1 ml-1 size-1.5 rounded-full"
                      style={{ backgroundColor: item.dotColor }}
                    />
                  )}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-9 gap-y-3">
              {FORMAT_ROW_2.map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-start font-display text-lg font-bold tracking-tight text-foreground/60 transition-colors duration-200 hover:text-foreground sm:text-xl"
                >
                  {item.label}
                  {item.dotColor && (
                    <span
                      aria-hidden="true"
                      className="mt-1 ml-1 size-1.5 rounded-full"
                      style={{ backgroundColor: item.dotColor }}
                    />
                  )}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* 4. แถบข้อความหลัก */}
      <section className="mx-auto w-full max-w-[1200px] px-6 py-24 text-center sm:py-36">
        <Reveal>
          <p className="text-base font-medium text-muted-foreground sm:text-lg">
            ในขณะที่คุณโฟกัสกับการเรียนรู้
          </p>
          <h2 className="mx-auto mt-3 max-w-4xl font-display text-4xl leading-[1.15] font-bold tracking-tight text-balance text-foreground sm:text-6xl lg:text-[68px]">
            Ebbflow จัดจังหวะทบทวนให้ทุกใบ
          </h2>
        </Reveal>
      </section>

      {/* 5. สามแผงลำดับขั้นตอน */}
      <section
        id="how-it-works"
        aria-label="ขั้นตอนการทำงานของ Ebbflow"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-6 pb-28 sm:gap-12 sm:pb-36"
      >
        {/* แผง 01 — สีม่วง */}
        <Reveal
          as="article"
          className="grid items-center gap-10 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-12 lg:grid-cols-2 lg:gap-14 lg:p-14"
        >
          <div className="flex flex-col items-start gap-4">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-kage-violet sm:text-7xl">
              01
            </span>
            <h3 className="font-display text-3xl leading-[1.18] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              เพิ่มสิ่งที่สำคัญ FSRS จะจำลองความจำให้ทุกใบ
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              สร้างการ์ดคำศัพท์ สูตรคำนวณ กายวิภาคศาสตร์ หรือโค้ด — หรือจะนำเข้าสำรับเดิม
              การ์ดทุกใบจะติดตามค่าความยาก ความเสถียร และโอกาสนึกออก แทนการคูณวันแบบตายตัว
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 transition-transform duration-200 ease-out hover:-translate-y-0.5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                กราฟความจำ DSR
              </span>
              <span className="rounded-full bg-[#A78BFA]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#5B35B8]">
                FSRS-6
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center">
              <div className="rounded-2xl border border-border bg-[#FAF7F2] px-5 py-3 text-center">
                <p className="text-xs font-semibold text-muted-foreground">
                  การ์ดที่กำลังติดตาม
                </p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  ปีกเล็กของกระดูกสฟีนอยด์
                </p>
              </div>

              <div aria-hidden="true" className="h-6 w-px bg-border" />
              <div
                aria-hidden="true"
                className="grid w-full max-w-sm grid-cols-3 border-t border-border"
              >
                <div className="mx-auto h-5 w-px bg-border" />
                <div className="mx-auto h-5 w-px bg-border" />
                <div className="mx-auto h-5 w-px bg-border" />
              </div>

              <div className="grid w-full max-w-sm grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-border bg-white p-3 text-center">
                  <span className="inline-block size-2 rounded-full bg-kage-violet" />
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    ความยาก
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    D 4.2
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-white p-3 text-center">
                  <span className="inline-block size-2 rounded-full bg-kage-blue" />
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    ความเสถียร
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    S 14.0d
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-white p-3 text-center">
                  <span className="inline-block size-2 rounded-full bg-kage-green" />
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    โอกาสนึกออก
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    R 90%
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center font-mono text-xs text-muted-foreground">
              นัดทบทวนรอบถัดไปเมื่อโอกาสนึกออกลดลงแตะ 90%
            </p>
          </div>
        </Reveal>

        {/* แผง 02 — สีชมพู */}
        <Reveal
          as="article"
          className="grid items-center gap-10 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-12 lg:grid-cols-2 lg:gap-14 lg:p-14"
        >
          <div className="order-2 flex flex-col lg:order-1">
            <div className="rounded-2xl border border-border bg-card p-5 transition-transform duration-200 ease-out hover:-translate-y-0.5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                  สำรับในเครื่อง · IndexedDB
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  พร้อมใช้ออฟไลน์
                </span>
              </div>
              <ul className="mt-3 divide-y divide-border">
                {DECK_QUEUE_ROWS.map((row) => (
                  <li
                    key={row.name}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span className="font-medium text-foreground">{row.name}</span>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 font-mono text-xs font-medium',
                        row.badge,
                      )}
                    >
                      {row.due}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 -mt-5 ml-4 rounded-2xl border border-border bg-white p-5 transition-transform duration-200 hover:-translate-y-0.5 sm:ml-10">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#F06CA8]/20 px-2.5 py-0.5 text-xs font-semibold text-[#9D225C]">
                  กำลังทบทวน
                </span>
                <span className="font-mono text-xs text-muted-foreground">วันนี้ 42 ใบ</span>
              </div>
              <p className="mt-2.5 font-display text-lg leading-snug font-bold text-foreground">
                ทบทวน: เส้นประสาท CN VII ออกจากกะโหลกผ่านช่องใด?
              </p>
              <div className="mt-3 grid grid-cols-4 gap-1.5 text-center font-mono text-xs">
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  ทวน · 10น.
                </span>
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  ยาก · 4ว.
                </span>
                <span className="rounded-full bg-primary py-1 font-semibold text-primary-foreground">
                  ดี · 9ว.
                </span>
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  ง่าย · 16ว.
                </span>
              </div>
            </div>
          </div>

          <div className="order-1 flex flex-col items-start gap-4 lg:order-2">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-kage-pink sm:text-7xl">
              02
            </span>
            <h3 className="font-display text-3xl leading-[1.18] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              ทบทวนเพียงไม่กี่นาทีต่อวัน เก็บทุกอย่างไว้ในเครื่องคุณ
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              สำรับการ์ดและประวัติการทบทวนเก็บอยู่ในเบราว์เซอร์ของคุณโดยไม่ต้องล็อกอิน
              ติดตั้งเป็นแอปใช้งานบนเครื่องบิน รถไฟ หรือพื้นที่ไร้สัญญาณได้ทันที
            </p>
          </div>
        </Reveal>

        {/* แผง 03 — สีส้ม */}
        <Reveal
          as="article"
          className="grid items-center gap-10 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-12 lg:grid-cols-2 lg:gap-14 lg:p-14"
        >
          <div className="flex flex-col items-start gap-4">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-kage-orange sm:text-7xl">
              03
            </span>
            <h3 className="font-display text-3xl leading-[1.18] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              ลดภาระทบทวนซ้ำ ปรับโมเดลให้เข้ากับสมองของคุณ
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              คำนวณปรับพารามิเตอร์ FSRS-6 จากสถิติการทบทวนจริงของคุณในเบราว์เซอร์
              พร้อมดูคาดการณ์ภาระงานล่วงหน้า 30 วันเพื่อไม่ให้การ์ดค้างสะสม
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 transition-transform duration-200 ease-out hover:-translate-y-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                ตารางทบทวน · 6 วันข้างหน้า
              </span>
              <span className="rounded-full bg-[#35C98E]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#19724B]">
                จำได้จริง 91%
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {FORECAST_DAYS.map((slot) => (
                <div
                  key={slot.day}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-[#FAF7F2] p-3"
                >
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    {slot.day}
                  </span>
                  <span
                    className={cn(
                      'rounded-lg px-2 py-1 text-xs font-semibold',
                      slot.chip,
                    )}
                  >
                    {slot.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-white px-4 py-2.5 text-xs">
              <span className="font-medium text-foreground">
                ตัวปรับแต่ง FSRS-6 ในเครื่องพร้อมใช้งาน
              </span>
              <span className="font-mono font-semibold text-[#2FA96B]">
                ภาระต่อวัน -18%
              </span>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 6. แถบพักสายตาสีฟ้าอ่อน */}
      <section className="w-full rounded-t-[48px] rounded-b-[48px] bg-kage-sky px-6 py-28 text-center sm:rounded-t-[80px] sm:rounded-b-[80px] sm:py-40">
        <Reveal className="mx-auto max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-foreground/65">
            ความจำแบบกฎยกกำลัง
          </p>
          <p className="mt-4 font-display text-3xl leading-[1.22] font-bold tracking-tight text-balance text-foreground sm:text-5xl">
            การทบทวนตรงจังหวะก่อนจะลืมเพียงครั้งเดียว มีค่ามากกว่าการท่องซ้ำแบบเร่งรีบห้าครั้ง
          </p>
          <Link
            to="/how-fsrs-works"
            className="mt-6 inline-block text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
          >
            อ่านวิธีที่ FSRS จำลองความจำของคุณ →
          </Link>
        </Reveal>
      </section>

      {/* 7. แผงปิดท้าย CTA */}
      <section className="mx-auto w-full max-w-[1200px] px-6 py-24 sm:py-32">
        <Reveal className="relative overflow-hidden rounded-[28px] border border-border bg-card px-6 py-16 text-center sm:px-20 sm:py-24">
          <CtaSideRibbons />
          <div className="relative z-10 mx-auto max-w-xl">
            <h2 className="font-display text-4xl leading-[1.15] font-bold tracking-tight text-balance text-foreground sm:text-5xl">
              หยุดทบทวนสิ่งที่คุณจำได้ดีอยู่แล้ว
            </h2>
            <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
              ฟรี $0 ตลอดไป เก็บข้อมูลในเครื่องของคุณ ไม่ต้องสมัครบัญชี แค่เปิด Ebbflow
              ในเบราว์เซอร์แล้วเริ่มจัดตารางด้วย FSRS-6 ได้ทันที
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/app"
                className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                เปิด Ebbflow
              </Link>
              <Link
                to="/how-fsrs-works"
                className="inline-flex items-center justify-center rounded-full bg-secondary px-7 py-3.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[#edd3c1]"
              >
                การทำงานของ FSRS
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 8. ราคาแบบแพ็กเกจเดียว */}
      <section
        id="pricing"
        aria-labelledby="pricing-heading"
        className="mx-auto w-full max-w-[1200px] px-6 py-12 sm:py-20"
      >
        <Reveal className="grid gap-12 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <h2
              id="pricing-heading"
              className="font-display text-3xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-4xl"
            >
              แพ็กเกจเดียว ฟรีตลอดไป
            </h2>
            <p className="mt-6 text-xs font-semibold tracking-wide text-muted-foreground">
              ฟรีเสมอ
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-7xl leading-none font-bold tracking-tight text-foreground sm:text-[96px]">
                $0
              </span>
              <span className="text-xl font-medium text-muted-foreground">/เดือน</span>
            </div>
          </div>

          <div className="flex flex-col items-start">
            <ul className="flex flex-col gap-3.5">
              {PRICING_CHECKLIST.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-base text-foreground"
                >
                  <Check
                    className="mt-1 size-5 shrink-0 text-kage-check"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                to="/app"
                className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                เปิด Ebbflow
              </Link>
              <Link
                to="/how-fsrs-works"
                className="text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
              >
                การทำงานของ FSRS →
              </Link>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              ฟรีตลอดไปสำหรับการใช้งานในเบราว์เซอร์ ·
              ระบบซิงค์ข้ามอุปกรณ์แบบเลือกเปิดเองกำลังพัฒนาเพิ่มเติม
            </p>
          </div>
        </Reveal>
      </section>

      {/* 9. คำถามที่พบบ่อย */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="mx-auto w-full max-w-[960px] px-6 pt-14 pb-28 sm:pt-20 sm:pb-36"
      >
        <Reveal>
          <h2
            id="faq-heading"
            className="text-center font-display text-3xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl"
          >
            คำถามที่พบบ่อย
          </h2>
          <div className="mt-10 divide-y divide-border rounded-[24px] border border-border bg-card px-6 sm:px-10">
            {FAQ.map((item) => (
              <details key={item.question} className="group py-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm font-medium text-foreground transition-colors duration-150 hover:text-kage-blue [&::-webkit-details-marker]:hidden">
                  <h3 className="text-base font-semibold sm:text-lg">{item.question}</h3>
                  <span
                    aria-hidden="true"
                    className="font-mono text-lg text-muted-foreground transition-transform duration-200 group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>
    </>
  )
}
