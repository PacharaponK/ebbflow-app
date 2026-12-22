import { useState } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { type Locale, marketingPath, setLocale, useT } from '@/lib/i18n'
import { siteCopy } from '@/lib/site'
import {
  faqSchema,
  organizationSchema,
  webApplicationSchema,
  websiteSchema,
} from '@/lib/structured-data'
import { cn } from '@/lib/utils'
import { getFaq } from './faq'
import { ForgettingCurveChart } from './ForgettingCurveChart'
import { HeroWorkflowPreview } from './HeroWorkflowPreview'
import { ProductDemoCard, ReviewDemo } from './ProductDemoCard'
import { Reveal } from './Reveal'
import { CtaSideRibbons, HeroRibbonArc } from './RibbonMotif'

type AudienceMode = 'students' | 'lifelong'

const AUDIENCE_COPY: Record<Locale, Record<AudienceMode, string>> = {
  th: {
    students:
      'ขับเคลื่อนด้วย FSRS-7 เพื่อคาดการณ์ช่วงเวลาที่คุณกำลังจะลืมการ์ดวิชาสอบ ภาษา หรือกายวิภาคศาสตร์แต่ละใบ และจัดตารางทบทวนให้พอดีก่อนความจำจางหาย',
    lifelong:
      'เก็บคลังคำศัพท์ สูตร และโน้ตความรู้ทางเทคนิคไว้ในเบราว์เซอร์ของคุณไปอีกหลายสิบปี ไม่ต้องสมัครบัญชี ไม่ผูกมัด และไม่เสียเวลาทวนซ้ำโดยเปล่าประโยชน์',
  },
  en: {
    students:
      'Powered by FSRS-7 to predict when you are about to forget each exam, language, or anatomy card — scheduling reviews right before memory fades.',
    lifelong:
      'Keep your vocabulary, formulas, and technical notes in your browser for decades. No account required, no lock-in, and no wasted repetition.',
  },
}

const FORMAT_ROWS: Record<
  Locale,
  {
    row1: readonly { label: string; dotColor: string | null }[]
    row2: readonly { label: string; dotColor: string | null }[]
  }
> = {
  th: {
    row1: [
      { label: 'FSRS-7', dotColor: '#3E63DD' },
      { label: 'ts-fsrs', dotColor: null },
      { label: 'สำรองข้อมูล', dotColor: '#35C98E' },
      { label: 'Anki .apkg', dotColor: null },
      { label: 'CSV / TSV', dotColor: null },
      { label: 'สมการ LaTeX', dotColor: '#A78BFA' },
      { label: 'ใช้งานออฟไลน์', dotColor: null },
    ],
    row2: [
      { label: 'การแพทย์', dotColor: '#F06CA8' },
      { label: 'ภาษา', dotColor: null },
      { label: 'นิติศาสตร์', dotColor: null },
      { label: 'อัลกอริทึม', dotColor: '#F5A63B' },
      { label: 'กายวิภาคศาสตร์', dotColor: null },
      { label: 'การ์ดเติมคำ', dotColor: null },
    ],
  },
  en: {
    row1: [
      { label: 'FSRS-7', dotColor: '#3E63DD' },
      { label: 'ts-fsrs', dotColor: null },
      { label: 'JSON Backup', dotColor: '#35C98E' },
      { label: 'Anki .apkg', dotColor: null },
      { label: 'CSV / TSV', dotColor: null },
      { label: 'LaTeX Math', dotColor: '#A78BFA' },
      { label: 'Offline PWA', dotColor: null },
    ],
    row2: [
      { label: 'Medicine', dotColor: '#F06CA8' },
      { label: 'Languages', dotColor: null },
      { label: 'Law', dotColor: null },
      { label: 'Algorithms', dotColor: '#F5A63B' },
      { label: 'Anatomy', dotColor: null },
      { label: 'Cloze Cards', dotColor: null },
    ],
  },
}

const PRICING_AVAILABLE_BY_LOCALE: Record<Locale, readonly string[]> = {
  th: [
    'จัดตารางความจำด้วยอัลกอริทึม FSRS-7 ตั้งแต่เริ่มต้น',
    'สร้างสำรับและแฟลชการ์ดได้ไม่จำกัด ทั้งแบบพื้นฐาน แบบไป-กลับ และแบบเติมคำ พร้อมสมการ LaTeX รูปภาพ และเสียง',
    'เก็บข้อมูลไว้ในเครื่องของคุณ พร้อมสำรองและกู้คืนด้วยไฟล์ JSON ได้ทุกเมื่อ',
    'นำเข้าไฟล์ CSV และสำรับ Anki .apkg พร้อมรูปภาพ เสียง และประวัติการทบทวนเดิม และส่งออกการ์ดเป็นไฟล์ CSV',
    'ปรับน้ำหนัก FSRS ในเบราว์เซอร์จากประวัติการทบทวนจริง (ครบ 1,000 ครั้งขึ้นไป) พร้อมสถิติและคาดการณ์การ์ดครบกำหนดล่วงหน้า 30 วัน',
    'ติดตั้งเป็นแอป และใช้งานได้แม้ไม่มีอินเทอร์เน็ต',
    'ไม่ต้องสมัครบัญชี ไม่มีการติดตามข้อมูล และไม่มีเพย์วอลล์รายเดือน',
  ],
  en: [
    'FSRS-7 memory scheduling out of the box',
    'Unlimited decks and cards: Basic, Reversed, and Cloze with LaTeX math, images, and audio',
    'Local-first storage on your device with full JSON backup and restore anytime',
    'Import CSV files and Anki .apkg packages with images, audio, and review history, plus CSV export',
    'In-browser FSRS parameter optimiser from your own review history (1,000+ reviews), with statistics and a 30-day due forecast',
    'Installable PWA that works completely offline',
    'No account required, no tracking, and no subscription paywall',
  ],
}

const DECK_QUEUE_BY_LOCALE: Record<
  Locale,
  readonly { name: string; due: string; badge: string }[]
> = {
  th: [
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
      badge: 'bg-[#35C98E]/20 text-state-review-ink',
    },
    {
      name: 'กฎหมายรัฐธรรมนูญ',
      due: 'ครบแล้ว 0 ใบ',
      badge: 'bg-[#F3E6D6] text-muted-foreground',
    },
  ],
  en: [
    {
      name: 'Neuroanatomy',
      due: '14 due',
      badge: 'bg-[#A78BFA]/20 text-[#5B35B8]',
    },
    {
      name: 'JLPT N3 Kanji',
      due: '22 due',
      badge: 'bg-[#F06CA8]/20 text-[#9D225C]',
    },
    {
      name: 'Graph Algorithms',
      due: '6 due',
      badge: 'bg-[#35C98E]/20 text-state-review-ink',
    },
    {
      name: 'Constitutional Law',
      due: '0 due',
      badge: 'bg-[#F3E6D6] text-muted-foreground',
    },
  ],
}

const FORECAST_DAYS_BY_LOCALE: Record<
  Locale,
  readonly { day: string; label: string; count: number; bar: string; chip: string }[]
> = {
  th: [
    {
      day: 'จันทร์',
      label: '12 ใบ · คันจิ',
      count: 12,
      bar: 'bg-[#F06CA8]',
      chip: 'bg-[#F06CA8]/18 text-[#9D225C]',
    },
    {
      day: 'อังคาร',
      label: '8 ใบ · กายวิภาค',
      count: 8,
      bar: 'bg-[#A78BFA]',
      chip: 'bg-[#A78BFA]/18 text-[#5B35B8]',
    },
    {
      day: 'พุธ',
      label: '4 ใบ · กราฟ',
      count: 4,
      bar: 'bg-[#F5A63B]',
      chip: 'bg-[#F5A63B]/20 text-state-learn-ink',
    },
    {
      day: 'พฤหัส',
      label: 'วันเบา · 3 ใบ',
      count: 3,
      bar: 'bg-[#35C98E]',
      chip: 'bg-[#35C98E]/18 text-state-review-ink',
    },
    {
      day: 'ศุกร์',
      label: '10 ใบ · คันจิ',
      count: 10,
      bar: 'bg-[#F06CA8]',
      chip: 'bg-[#F06CA8]/18 text-[#9D225C]',
    },
    {
      day: 'เสาร์',
      label: '6 ใบ · กฎหมาย',
      count: 6,
      bar: 'bg-[#3E63DD]',
      chip: 'bg-[#3E63DD]/15 text-[#2241A8]',
    },
  ],
  en: [
    {
      day: 'Mon',
      label: '12 · Kanji',
      count: 12,
      bar: 'bg-[#F06CA8]',
      chip: 'bg-[#F06CA8]/18 text-[#9D225C]',
    },
    {
      day: 'Tue',
      label: '8 · Anatomy',
      count: 8,
      bar: 'bg-[#A78BFA]',
      chip: 'bg-[#A78BFA]/18 text-[#5B35B8]',
    },
    {
      day: 'Wed',
      label: '4 · Graphs',
      count: 4,
      bar: 'bg-[#F5A63B]',
      chip: 'bg-[#F5A63B]/20 text-state-learn-ink',
    },
    {
      day: 'Thu',
      label: 'Light · 3',
      count: 3,
      bar: 'bg-[#35C98E]',
      chip: 'bg-[#35C98E]/18 text-state-review-ink',
    },
    {
      day: 'Fri',
      label: '10 · Kanji',
      count: 10,
      bar: 'bg-[#F06CA8]',
      chip: 'bg-[#F06CA8]/18 text-[#9D225C]',
    },
    {
      day: 'Sat',
      label: '6 · Law',
      count: 6,
      bar: 'bg-[#3E63DD]',
      chip: 'bg-[#3E63DD]/15 text-[#2241A8]',
    },
  ],
}

function FormatTagRow({
  items,
  muted,
}: {
  items: readonly { label: string; dotColor: string | null }[]
  muted?: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {items.map((item) => (
        <span
          key={item.label}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border border-border-strong/80 bg-[#FFFBF5] px-4 py-1.5 font-display text-sm font-bold tracking-tight shadow-[0_2px_0_rgba(46,10,46,0.05)] sm:text-base',
            muted ? 'text-foreground/70' : 'text-foreground/85',
          )}
        >
          {item.dotColor && (
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: item.dotColor }}
            />
          )}
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  )
}

export function LandingPage({
  syncEnabled = import.meta.env.VITE_SYNC === 'true',
}: {
  syncEnabled?: boolean
} = {}) {
  const { locale, t } = useT()
  const [audience, setAudience] = useState<AudienceMode>('students')
  const copy = siteCopy(locale)
  const faq = getFaq(locale)
  const formats = FORMAT_ROWS[locale]
  const pricingAvailable = PRICING_AVAILABLE_BY_LOCALE[locale]
  const deckQueueRows = DECK_QUEUE_BY_LOCALE[locale]
  const forecastDays = FORECAST_DAYS_BY_LOCALE[locale]
  const guidePath = marketingPath('/how-fsrs-works', locale)
  const dsrMetrics = [
    { label: t('ความยาก', 'Difficulty'), value: 'D 4.2', dot: 'bg-kage-violet' },
    { label: t('ความเสถียร', 'Stability'), value: 'S 14.0d', dot: 'bg-kage-blue' },
    { label: t('โอกาสนึกออก', 'Recall'), value: 'R 90%', dot: 'bg-kage-green' },
  ]

  return (
    <>
      <Seo
        title={copy.title}
        fullTitle
        description={copy.description}
        path={marketingPath('/', locale)}
        locale={locale}
        alternates={{ th: '/', en: '/en' }}
        jsonLd={[
          organizationSchema(),
          websiteSchema(locale),
          webApplicationSchema(locale),
          faqSchema(faq),
        ]}
      />

      <section className="relative px-4 pt-20 pb-12 sm:px-6 sm:pt-24 sm:pb-20 lg:pt-28">
        <HeroRibbonArc />
        <div className="relative mx-auto grid max-w-6xl items-center gap-7 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <div className="mx-auto flex max-w-xl flex-col items-start gap-4 sm:gap-6">
            <h1 className="font-display text-3xl leading-[1.3] font-bold text-balance sm:text-5xl lg:text-[3.25rem]">
              {t('แฟลชการ์ดที่ช่วยเลือกเวลาทวนให้คุณ', 'Flashcards that plan your next review')}
            </h1>
            <p className="max-w-md leading-relaxed text-muted-foreground sm:text-lg">
              {t(
                'ลองนึกคำตอบ แล้วบอกว่าจำได้แค่ไหน Ebbflow จะเลือกรอบทบทวนถัดไปให้การ์ดแต่ละใบ',
                'Think of the answer, then rate how well you remembered it. Ebbflow schedules the next review for each card.',
              )}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                to="/app"
                onClick={() => setLocale(locale)}
                className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {t('เปิด Ebbflow', 'Open Ebbflow')}
              </Link>
              <Link
                to={guidePath}
                className="py-2 text-sm font-semibold underline decoration-border-strong underline-offset-4 hover:decoration-current"
              >
                {t('การทำงานของ FSRS', 'How FSRS works')}
              </Link>
            </div>
            <p className="text-sm text-muted-foreground">
              {syncEnabled
                ? t(
                    'ใช้ออฟไลน์ได้ · เลือกซิงก์ข้ามอุปกรณ์ได้',
                    'Works offline · Optional cross-device sync',
                  )
                : t(
                    'เก็บข้อมูลในเครื่อง · ใช้ออฟไลน์ได้',
                    'Stored on your device · Works offline',
                  )}
            </p>
          </div>
          <ReviewDemo />
        </div>
      </section>

      {/* 2. Interactive demo */}
      <section
        id="demo"
        aria-label={t('ตัวอย่างการใช้งานแบบโต้ตอบ', 'Interactive demo')}
        className="mx-auto w-full max-w-[1200px] scroll-mt-6 px-4 pb-12 sm:px-6 sm:pb-20"
      >
        <Reveal>
          <ProductDemoCard />
        </Reveal>
      </section>

      {/* 3. Formats & subjects */}
      <section
        id="formats"
        aria-label={t('รูปแบบไฟล์ที่รองรับและสาขาวิชา', 'Supported formats and subjects')}
        className="mx-auto w-full max-w-[1200px] scroll-mt-6 px-6 py-8 sm:py-12"
      >
        <Reveal>
          <p className="text-center text-xs font-semibold tracking-wide text-muted-foreground">
            {t(
              'ออกแบบเพื่อรูปแบบไฟล์เปิดและการเรียนรู้จริงจัง',
              'Built for open formats and serious long-term learning',
            )}
          </p>
          <div className="mt-7 flex flex-col items-center gap-3.5">
            <FormatTagRow items={formats.row1} />
            <FormatTagRow items={formats.row2} muted />
          </div>
        </Reveal>
      </section>

      {/* 4. Statement banner */}
      <section className="paper-dot-grid-dark mx-3 my-8 rounded-[36px] bg-[#1F2F6B] px-6 py-20 text-center text-[#FAF1E6] sm:mx-6 sm:rounded-[56px] sm:py-28">
        <Reveal className="mx-auto max-w-4xl">
          <p className="text-base font-medium text-[#FAF1E6]/75 sm:text-lg">
            {t('ในขณะที่คุณโฟกัสกับการเรียนรู้', 'While you focus on learning')}
          </p>
          <h2 className="mx-auto mt-3 max-w-4xl font-display text-4xl leading-[1.15] font-bold tracking-tight text-balance text-[#FAF1E6] sm:text-6xl lg:text-[68px]">
            {t('Ebbflow จัดจังหวะทบทวนให้ทุกใบ', 'Ebbflow times every review for you')}
          </h2>
        </Reveal>
      </section>

      {/* 5. Three step panels */}
      <section
        id="how-it-works"
        aria-label={t('ขั้นตอนการทำงานของ Ebbflow', 'How Ebbflow works')}
        className="mx-auto flex w-full max-w-[1200px] scroll-mt-6 flex-col gap-8 px-4 pt-12 pb-16 sm:gap-12 sm:px-6 sm:pt-16 sm:pb-36"
      >
        <div className="grid items-center gap-6 lg:grid-cols-[1fr_1.18fr] lg:gap-16">
          <div className="flex min-w-0 flex-col items-start gap-4">
            <h2 className="font-display text-3xl leading-snug font-bold sm:text-4xl">
              {t('จากสำรับแรกถึงวันทบทวน', 'From your first deck to your next review')}
            </h2>
            <fieldset
              aria-label={t('เลือกมุมมองผู้ใช้งาน', 'Choose learner view')}
              className="relative grid w-full max-w-[380px] min-w-0 grid-cols-2 rounded-full border border-border bg-card p-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-primary',
                  audience === 'lifelong' && 'translate-x-full',
                )}
              />
              <button
                type="button"
                aria-pressed={audience === 'students'}
                onClick={() => setAudience('students')}
                className={cn(
                  'relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm',
                  audience === 'students' ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {t('สำหรับผู้เรียน', 'For students')}
              </button>
              <button
                type="button"
                aria-pressed={audience === 'lifelong'}
                onClick={() => setAudience('lifelong')}
                className={cn(
                  'relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm',
                  audience === 'lifelong' ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {t('สำหรับผู้เรียนรู้ตลอดชีวิต', 'Lifelong learners')}
              </button>
            </fieldset>

            <p className="max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
              {AUDIENCE_COPY[locale][audience]}
            </p>
          </div>
          <HeroWorkflowPreview />
        </div>
        {/* แผง 01 — สีม่วง */}
        <Reveal
          as="article"
          className="grid min-w-0 items-center gap-6 rounded-2xl border border-border-strong bg-[#FFFBF5] p-4 sm:gap-10 sm:p-10 lg:grid-cols-2 lg:gap-14 lg:p-14"
        >
          <div className="flex flex-col items-start gap-4">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-[#8a64ec] sm:text-7xl">
              01
            </span>
            <h3 className="font-display text-3xl leading-[1.18] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              {t(
                'เพิ่มสิ่งที่สำคัญ FSRS จะจำลองความจำให้ทุกใบ',
                'Add what matters; FSRS models every card',
              )}
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              {t(
                'สร้างการ์ดคำศัพท์ สูตรคำนวณ กายวิภาคศาสตร์ หรือโค้ด — หรือเริ่มจากสำรับพร้อมใช้งาน การ์ดทุกใบจะติดตามค่าความยาก ความเสถียร และโอกาสนึกออก แทนการคูณวันแบบตายตัว',
                'Create cards for languages, formulas, anatomy, or code — or start from starter decks. Every card tracks Difficulty, Stability, and Retrievability instead of fixed multipliers.',
              )}
            </p>
          </div>

          <div className="min-w-0 sm:rounded-2xl sm:border sm:border-border-strong sm:bg-card sm:p-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                {t('ตัวอย่างกราฟความจำ DSR', 'Sample DSR memory curve')}
              </span>
              <span className="rounded-full bg-[#A78BFA]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#5B35B8]">
                FSRS-6
              </span>
            </div>

            <ForgettingCurveChart className="mt-4" />

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {dsrMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="flex items-center justify-between gap-2 sm:flex-col sm:justify-start"
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className={cn('size-1.5 rounded-full', metric.dot)}
                    />
                    <span>{metric.label}</span>
                  </div>
                  <p className="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-4 text-center font-mono text-xs text-muted-foreground">
              {t(
                'นัดทบทวนรอบถัดไปเมื่อโอกาสนึกออกลดลงแตะ 90%',
                'Next review scheduled right when recall reaches 90%',
              )}
            </p>
          </div>
        </Reveal>

        {/* Panel 02 */}
        <Reveal
          as="article"
          className="grid min-w-0 items-center gap-6 rounded-2xl border border-border-strong bg-[#FFFBF5] p-4 sm:gap-10 sm:p-10 lg:grid-cols-2 lg:gap-14 lg:p-14"
        >
          <div className="order-2 flex flex-col lg:order-1">
            <div className="min-w-0 sm:rounded-2xl sm:border sm:border-border-strong sm:bg-card sm:p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                  {t('สำรับในเครื่อง', 'Local decks')}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {t('เก็บในเครื่อง', 'On device')}
                </span>
              </div>
              <ul className="mt-3 divide-y divide-border">
                {deckQueueRows.map((row) => (
                  <li
                    key={row.name}
                    className="flex flex-wrap items-center justify-between gap-1 py-2.5 text-sm"
                  >
                    <span className="font-medium text-foreground">{row.name}</span>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums',
                        row.badge,
                      )}
                    >
                      {row.due}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mt-4 rounded-2xl border border-border-strong bg-card p-3 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#F06CA8]/20 px-2.5 py-0.5 text-xs font-semibold text-[#9D225C]">
                  {t('กำลังทบทวน', 'Reviewing')}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {t('วันนี้ 42 ใบ', '42 due today')}
                </span>
              </div>
              <p className="mt-2.5 font-display text-lg leading-snug font-bold text-foreground">
                {t(
                  'ทบทวน: เส้นประสาท CN VII ออกจากกะโหลกผ่านช่องใด?',
                  'Review: Through which foramen does CN VII exit the skull?',
                )}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-1.5 text-center text-xs whitespace-nowrap sm:grid-cols-4">
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  {t('อีกครั้ง · 10น.', 'Again · 10m')}
                </span>
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  {t('ยาก · 4ว.', 'Hard · 4d')}
                </span>
                <span className="rounded-full bg-primary py-1 font-semibold text-primary-foreground">
                  {t('ดี · 9ว.', 'Good · 9d')}
                </span>
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  {t('ง่าย · 16ว.', 'Easy · 16d')}
                </span>
              </div>
            </div>
          </div>

          <div className="order-1 flex flex-col items-start gap-4 lg:order-2">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-[#d94a88] sm:text-7xl">
              02
            </span>
            <h3 className="font-display text-3xl leading-[1.18] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              {t(
                'ทบทวนเพียงไม่กี่นาทีต่อวัน เก็บทุกอย่างไว้ในเครื่องคุณ',
                'Review in minutes a day, stored on your device',
              )}
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              {t(
                'สำรับการ์ดและประวัติการทบทวนเก็บอยู่ในเบราว์เซอร์ของคุณโดยไม่ต้องล็อกอิน และสำรองเป็นไฟล์ได้ทุกเมื่อ ติดตั้งเป็นแอปแล้วเปิดใช้ได้แม้ไม่มีอินเทอร์เน็ต',
                'Your decks and review history stay in your browser with no sign-in required, ready to back up as a file anytime. Install as an app and study completely offline.',
              )}
            </p>
          </div>
        </Reveal>

        {/* Panel 03 */}
        <Reveal
          as="article"
          className="grid min-w-0 items-center gap-6 rounded-2xl border border-border-strong bg-[#FFFBF5] p-4 sm:gap-10 sm:p-10 lg:grid-cols-2 lg:gap-14 lg:p-14"
        >
          <div className="flex flex-col items-start gap-4">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-[#b86e12] sm:text-7xl">
              03
            </span>
            <span className="rounded-full bg-[#35C98E]/18 px-3 py-1 text-xs font-semibold text-state-review-ink">
              {t('พร้อมใช้งานในเครื่อง', 'Available on device')}
            </span>
            <h3 className="font-display text-3xl leading-[1.18] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              {t(
                'ลดภาระทบทวนซ้ำ ปรับโมเดลให้เข้ากับสมองของคุณ',
                'Fewer redundant reviews, tuned to your memory',
              )}
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              {t(
                'ปรับน้ำหนัก FSRS ในเบราว์เซอร์จากประวัติการทบทวนจริงของคุณ (เริ่มปรับได้เมื่อมีประวัติครบ 1,000 ครั้ง และแสดงคะแนนทำนายให้เปรียบเทียบก่อนบันทึก) พร้อมดูคาดการณ์การ์ดที่จะถึงกำหนดล่วงหน้า 30 วันเพื่อไม่ให้การ์ดค้างสะสม',
                'Optimise FSRS weights right in your browser from your own review history (starting at 1,000 reviews, with a prediction score preview before applying) and see your 30-day due forecast to keep workload steady.',
              )}
            </p>
          </div>

          <div className="min-w-0 sm:rounded-2xl sm:border sm:border-border-strong sm:bg-card sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                {t('ตัวอย่างตารางทบทวน 6 วัน', 'Sample six-day review schedule')}
              </span>
              <span className="rounded-full bg-[#35C98E]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-state-review-ink">
                {t('จำได้จริง 91%', '91% true retention')}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {forecastDays.map((slot) => (
                <div
                  key={slot.day}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-[#FAF7F2] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {slot.day}
                    </span>
                    <span className="font-mono text-[11px] text-ink-faint">
                      {slot.count}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="flex h-7 items-end rounded-lg border border-border/60 bg-white/85 px-1.5 pb-1"
                  >
                    <span
                      className={cn('w-full rounded-sm', slot.bar)}
                      style={{ height: `${Math.round((slot.count / 12) * 100)}%` }}
                    />
                  </div>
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

            <div className="mt-4 border-t border-dashed border-border pt-4">
              <div className="flex items-center justify-between rounded-xl border border-border-strong/70 bg-[#FFFDF9] px-4 py-2.5 text-xs">
                <span className="font-medium text-foreground">
                  {t(
                    'ตัวปรับแต่ง FSRS ในเครื่อง · ตัวอย่างข้อมูล',
                    'In-browser FSRS optimiser · sample data',
                  )}
                </span>
                <span className="font-mono font-semibold text-state-review-ink">
                  {t('ภาระต่อวัน -18%', 'Daily load -18%')}
                </span>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 6. Pause band */}
      <section className="paper-ruled w-full rounded-t-[48px] rounded-b-[48px] bg-kage-sky px-6 py-28 text-center sm:rounded-t-[80px] sm:rounded-b-[80px] sm:py-40">
        <Reveal className="mx-auto max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-foreground/65">
            {t('ความจำแบบกฎยกกำลัง', 'Power-law forgetting')}
          </p>
          <p className="mt-4 font-display text-3xl leading-[1.22] font-bold tracking-tight text-balance text-foreground sm:text-5xl">
            {t(
              'การทบทวนตรงจังหวะก่อนจะลืมเพียงครั้งเดียว มีค่ามากกว่าการท่องซ้ำแบบเร่งรีบห้าครั้ง',
              'One well-timed review right before you forget beats five rushed cram sessions.',
            )}
          </p>
          <Link
            to={guidePath}
            className="mt-6 inline-block text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
          >
            {t('อ่านวิธีที่ FSRS จำลองความจำของคุณ →', 'Read how FSRS models your memory →')}
          </Link>
        </Reveal>
      </section>

      {/* 7. Pricing */}
      <section
        id="pricing"
        aria-labelledby="pricing-heading"
        className="mx-auto w-full max-w-[1200px] scroll-mt-6 px-6 py-12 sm:py-20"
      >
        <Reveal className="card-tactile grid gap-12 rounded-[28px] border border-border-strong bg-[#FFFBF5] p-8 sm:p-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div className="lg:border-r lg:border-dashed lg:border-border-strong lg:pr-12">
            <h2
              id="pricing-heading"
              className="font-display text-3xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-4xl"
            >
              {t('แพ็กเกจเดียว ฟรีตลอดไป', 'One plan, free forever')}
            </h2>
            <p className="mt-6 text-xs font-semibold tracking-wide text-muted-foreground">
              {t('ฟรีเสมอ', 'Always free')}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-7xl leading-none font-bold tracking-tight text-foreground sm:text-[96px]">
                $0
              </span>
              <span className="text-xl font-medium text-muted-foreground">
                {t('/เดือน', '/month')}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start">
            <ul
              className="flex flex-col gap-3.5"
              aria-label={t('ใช้งานได้แล้ววันนี้', 'Available today')}
            >
              {pricingAvailable.map((item) => (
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

            <div className="mt-7 w-full rounded-2xl border border-border bg-card p-4">
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-foreground">
                <RefreshCw className="size-3.5 text-kage-blue" aria-hidden="true" />
                <span>
                  {syncEnabled
                    ? t(
                        'ซิงก์ข้ามอุปกรณ์แบบเลือกเปิดได้ (เปิดให้บริการบนโฮสต์นี้)',
                        'Optional cross-device sync (enabled on this host)',
                      )
                    : t(
                        'ซิงก์ข้ามอุปกรณ์แบบเลือกเปิดได้ (ขึ้นอยู่กับผู้ให้บริการโฮสต์)',
                        'Optional cross-device sync (depends on host)',
                      )}
                </span>
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {syncEnabled
                  ? t(
                      'โฮสต์นี้เปิดบริการซิงก์แบบไม่บังคับ เปิดใช้ได้ในเมนู “บัญชีและซิงก์” ภายในแอป โดยวิธีเข้าสู่ระบบที่มีให้เลือกขึ้นอยู่กับการตั้งค่าของโฮสต์นี้',
                      'This host offers optional sync in the "Account & sync" panel inside the app. Available sign-in methods depend on what this host has configured.',
                    )
                  : t(
                      'ซิงก์ข้ามอุปกรณ์เป็นส่วนเสริมแบบโฮสต์เองและขึ้นอยู่กับผู้ให้บริการโฮสต์ เวอร์ชันนี้เก็บข้อมูลในเครื่องเท่านั้น ไม่มีการเข้าสู่ระบบ แต่สำรองและย้ายข้อมูลด้วยไฟล์ JSON ได้ทุกเมื่อ',
                      'Cross-device sync is an optional self-hosted add-on that depends on the host. This build stores everything locally with no sign-in, and you can back up or move your library with a JSON file anytime.',
                    )}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                to="/app"
                onClick={() => setLocale(locale)}
                className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                {t('เปิด Ebbflow', 'Open Ebbflow')}
              </Link>
              <Link
                to={guidePath}
                className="text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
              >
                {t('การทำงานของ FSRS →', 'How FSRS works →')}
              </Link>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {t('ฟรีตลอดไปสำหรับการใช้งานในเบราว์เซอร์', 'Free forever in your browser.')}
            </p>
          </div>
        </Reveal>
      </section>

      {/* 8. FAQ */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="mx-auto w-full max-w-[960px] scroll-mt-6 px-6 pt-14 pb-8 sm:pt-20 sm:pb-12"
      >
        <Reveal>
          <h2
            id="faq-heading"
            className="text-center font-display text-3xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl"
          >
            {t('คำถามที่พบบ่อย', 'Frequently asked questions')}
          </h2>
          <div className="card-tactile mt-10 divide-y divide-border rounded-[24px] border border-border-strong bg-card px-6 sm:px-10">
            {faq.map((item) => (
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

      {/* 9. Closing CTA */}
      <section className="mx-auto w-full max-w-[1200px] px-6 py-24 sm:py-32">
        <Reveal className="paper-dot-grid card-tactile relative overflow-hidden rounded-[28px] border border-border-strong bg-card px-6 py-16 text-center sm:px-20 sm:py-24">
          <CtaSideRibbons />
          <div className="relative z-10 mx-auto max-w-xl">
            <h2 className="font-display text-4xl leading-[1.15] font-bold tracking-tight text-balance text-foreground sm:text-5xl">
              {t('หยุดทบทวนสิ่งที่คุณจำได้ดีอยู่แล้ว', 'Stop reviewing what you already know')}
            </h2>
            <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
              {t(
                'ฟรี $0 ตลอดไป เก็บข้อมูลในเครื่องของคุณ ไม่ต้องสมัครบัญชี แค่เปิด Ebbflow ในเบราว์เซอร์แล้วเริ่มจัดตารางด้วย FSRS-7 ได้ทันที',
                'Free forever at $0. Stored locally with no account required — open Ebbflow in your browser and start scheduling with FSRS-7.',
              )}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/app"
                onClick={() => setLocale(locale)}
                className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                {t('เปิด Ebbflow', 'Open Ebbflow')}
              </Link>
              <Link
                to={guidePath}
                className="inline-flex items-center justify-center rounded-full bg-secondary px-7 py-3.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary-hover"
              >
                {t('การทำงานของ FSRS', 'How FSRS works')}
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  )
}
