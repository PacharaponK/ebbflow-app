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
import { CtaSideRibbons, HeroRibbonArc } from './RibbonMotif'

type AudienceMode = 'students' | 'lifelong'

const AUDIENCE_COPY: Record<AudienceMode, string> = {
  students:
    'Built on FSRS-6 to predict when you are about to forget each exam, language, or anatomy card and schedule the review right before it fades.',
  lifelong:
    'Store decades of vocabulary, formulas, and technical notes locally in your browser. Zero accounts, zero lock-in, and zero wasted reviews.',
}

const FORMAT_ROW_1 = [
  { label: 'FSRS-6', dotColor: '#3E63DD' },
  { label: 'Anki .apkg', dotColor: null },
  { label: 'CSV / TSV', dotColor: null },
  { label: 'LaTeX maths', dotColor: '#A78BFA' },
  { label: 'IndexedDB', dotColor: null },
  { label: 'Offline PWA', dotColor: '#35C98E' },
  { label: 'ts-fsrs', dotColor: null },
] as const

const FORMAT_ROW_2 = [
  { label: 'Medicine', dotColor: '#F06CA8' },
  { label: 'Languages', dotColor: null },
  { label: 'Law', dotColor: null },
  { label: 'Algorithms', dotColor: '#F5A63B' },
  { label: 'Anatomy', dotColor: null },
  { label: 'Cloze', dotColor: null },
] as const

const PRICING_CHECKLIST = [
  'Full FSRS-6 & FSRS-7 memory scheduling out of the box',
  'Unlimited decks, cards, images, cloze & LaTeX maths',
  'Local-first IndexedDB storage that works completely offline',
  'In-browser parameter optimiser fitted to your review history',
  'Import & export CSV files and Anki .apkg deck packages',
  'Zero accounts, zero trackers, and no subscription paywalls',
] as const

const DECK_QUEUE_ROWS = [
  { name: 'Neuroanatomy', due: '14 due', badge: 'bg-[#A78BFA]/20 text-[#5B35B8]' },
  { name: 'JLPT N3 Kanji', due: '22 due', badge: 'bg-[#F06CA8]/20 text-[#9D225C]' },
  { name: 'Graph Algorithms', due: '6 due', badge: 'bg-[#35C98E]/20 text-[#19724B]' },
  {
    name: 'Constitutional Law',
    due: '0 due',
    badge: 'bg-[#F3E6D6] text-muted-foreground',
  },
] as const

const FORECAST_DAYS = [
  { day: 'Mon', label: '12 due · Kanji', chip: 'bg-[#F06CA8]/18 text-[#9D225C]' },
  { day: 'Tue', label: '8 due · Anatomy', chip: 'bg-[#A78BFA]/18 text-[#5B35B8]' },
  { day: 'Wed', label: '4 due · Graphs', chip: 'bg-[#F5A63B]/20 text-[#9A5706]' },
  { day: 'Thu', label: 'Light day · 3 due', chip: 'bg-[#35C98E]/18 text-[#19724B]' },
  { day: 'Fri', label: '10 due · Kanji', chip: 'bg-[#F06CA8]/18 text-[#9D225C]' },
  { day: 'Sat', label: '6 due · Law', chip: 'bg-[#3E63DD]/15 text-[#2241A8]' },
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

      {/* 1. Hero */}
      <section className="relative pt-20 pb-14 sm:pt-24 sm:pb-20">
        <HeroRibbonArc />
        <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-end gap-10 px-6 lg:grid-cols-[1.18fr_0.92fr] lg:gap-16">
          <div>
            <h1 className="font-display text-5xl leading-[1.02] font-bold tracking-tight text-balance text-foreground sm:text-7xl lg:text-[84px]">
              Remember more. <span className="block">Review less.</span>
            </h1>
          </div>

          <div className="flex flex-col items-start gap-5">
            <fieldset
              aria-label="Choose reader perspective"
              className="relative grid w-[276px] min-w-0 grid-cols-2 rounded-full border border-border bg-card p-1"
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
                For students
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
                For self-learners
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
                Open Ebbflow
              </Link>
              <Link
                to="/how-fsrs-works"
                className="inline-flex items-center justify-center rounded-full bg-secondary px-7 py-3.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[#edd3c1]"
              >
                How FSRS works
              </Link>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-kage-green" />
              <span>FSRS-6 · Local-first &amp; offline · Early development</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Product Demo Card */}
      <section
        id="demo"
        aria-label="Interactive product preview"
        className="mx-auto w-full max-w-[1200px] px-6 pb-20 sm:pb-28"
      >
        <ProductDemoCard />
      </section>

      {/* 3. Open Formats & Disciplines Strip */}
      <section
        id="formats"
        aria-label="Supported formats and study disciplines"
        className="mx-auto w-full max-w-[1200px] px-6 py-8 sm:py-12"
      >
        <p className="text-center text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          Built for open formats &amp; serious study
        </p>
        <div className="mt-7 flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-x-9 gap-y-3">
            {FORMAT_ROW_1.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-start font-display text-lg font-bold tracking-tight text-foreground/75 sm:text-xl"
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
                className="inline-flex items-start font-display text-lg font-bold tracking-tight text-foreground/60 sm:text-xl"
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
      </section>

      {/* 4. Statement Band */}
      <section className="mx-auto w-full max-w-[1200px] px-6 py-24 text-center sm:py-36">
        <p className="text-base font-medium text-muted-foreground sm:text-lg">
          While you focus on learning,
        </p>
        <h2 className="mx-auto mt-3 max-w-4xl font-display text-5xl leading-[1.03] font-bold tracking-tight text-balance text-foreground sm:text-6xl lg:text-[72px]">
          Ebbflow times every review.
        </h2>
      </section>

      {/* 5. Three Numbered Panels */}
      <section
        id="how-it-works"
        aria-label="How Ebbflow works"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-6 pb-28 sm:gap-12 sm:pb-36"
      >
        {/* Panel 01 — Violet */}
        <article className="grid items-center gap-10 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-12 lg:grid-cols-2 lg:gap-14 lg:p-14">
          <div className="flex flex-col items-start gap-4">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-kage-violet sm:text-7xl">
              01
            </span>
            <h3 className="font-display text-3xl leading-[1.08] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              Add what matters. FSRS models each memory.
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              Write cards for vocabulary, formulas, anatomy, or code—or import an existing
              deck. Every card tracks difficulty, stability, and retrievability instead of
              crude fixed intervals.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                DSR Memory Graph
              </span>
              <span className="rounded-full bg-[#A78BFA]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#5B35B8]">
                FSRS-6
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center">
              <div className="rounded-2xl border border-border bg-[#FAF7F2] px-5 py-3 text-center">
                <p className="text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                  Active card
                </p>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  Lesser wings of sphenoid bone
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
                  <p className="mt-1 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    Difficulty
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    D 4.2
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-white p-3 text-center">
                  <span className="inline-block size-2 rounded-full bg-kage-blue" />
                  <p className="mt-1 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    Stability
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    S 14.0d
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-white p-3 text-center">
                  <span className="inline-block size-2 rounded-full bg-kage-green" />
                  <p className="mt-1 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    Recall
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                    R 90%
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center font-mono text-xs text-muted-foreground">
              Next review scheduled when recall crosses 90%
            </p>
          </div>
        </article>

        {/* Panel 02 — Pink */}
        <article className="grid items-center gap-10 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-12 lg:grid-cols-2 lg:gap-14 lg:p-14">
          <div className="order-2 flex flex-col lg:order-1">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                  Local Decks · IndexedDB
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  Offline ready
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
                <span className="rounded-full bg-[#F06CA8]/20 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.1em] text-[#9D225C] uppercase">
                  Reviewing now
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  42 due today
                </span>
              </div>
              <p className="mt-2.5 font-display text-lg font-bold text-foreground">
                Recall: Which foramen transmits CN VII?
              </p>
              <div className="mt-3 grid grid-cols-4 gap-1.5 text-center font-mono text-xs">
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  Again · 10m
                </span>
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  Hard · 4d
                </span>
                <span className="rounded-full bg-primary py-1 font-semibold text-primary-foreground">
                  Good · 9d
                </span>
                <span className="rounded-full border border-border bg-[#FAF7F2] py-1">
                  Easy · 16d
                </span>
              </div>
            </div>
          </div>

          <div className="order-1 flex flex-col items-start gap-4 lg:order-2">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-kage-pink sm:text-7xl">
              02
            </span>
            <h3 className="font-display text-3xl leading-[1.08] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              Review for minutes a day. Keep everything on your device.
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              Decks and review logs are stored locally in your browser with zero account
              wall. Install Ebbflow as an offline app and study on planes, trains, or
              quiet desks.
            </p>
          </div>
        </article>

        {/* Panel 03 — Orange */}
        <article className="grid items-center gap-10 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-12 lg:grid-cols-2 lg:gap-14 lg:p-14">
          <div className="flex flex-col items-start gap-4">
            <span className="font-display text-6xl leading-none font-bold tracking-tight text-kage-orange sm:text-7xl">
              03
            </span>
            <h3 className="font-display text-3xl leading-[1.08] font-bold tracking-tight text-balance text-foreground sm:text-4xl">
              Watch your workload shrink. Personalise to your brain.
            </h3>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground">
              Fit FSRS-6 parameters directly to your own review history in the browser,
              and preview a 30-day workload forecast so reviews never pile up
              unexpectedly.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Review Schedule · Next 6 days
              </span>
              <span className="rounded-full bg-[#35C98E]/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#19724B]">
                91% true retention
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
                Local FSRS-6 optimiser ready
              </span>
              <span className="font-mono font-semibold text-[#2FA96B]">
                -18% daily load
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* 6. Sky Blue Breathing Band */}
      <section className="w-full rounded-t-[48px] rounded-b-[48px] bg-kage-sky px-6 py-28 text-center sm:rounded-t-[80px] sm:rounded-b-[80px] sm:py-40">
        <div className="mx-auto max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-foreground/65 uppercase">
            Power-law memory
          </p>
          <p className="mt-4 font-display text-3xl leading-[1.12] font-bold tracking-tight text-balance text-foreground sm:text-5xl">
            One review right at the edge of forgetting replaces five hurried ones.
          </p>
          <Link
            to="/how-fsrs-works"
            className="mt-6 inline-block text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
          >
            Read how FSRS models your memory →
          </Link>
        </div>
      </section>

      {/* 7. Closing CTA Panel */}
      <section className="mx-auto w-full max-w-[1200px] px-6 py-24 sm:py-32">
        <div className="relative overflow-hidden rounded-[28px] border border-border bg-card px-6 py-16 text-center sm:px-20 sm:py-24">
          <CtaSideRibbons />
          <div className="relative z-10 mx-auto max-w-xl">
            <h2 className="font-display text-4xl leading-[1.04] font-bold tracking-tight text-balance text-foreground sm:text-6xl">
              Stop reviewing what you already know.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
              $0 forever, local-first, and no account required. Open Ebbflow in your
              browser and start scheduling with FSRS-6.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/app"
                className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Open Ebbflow
              </Link>
              <Link
                to="/how-fsrs-works"
                className="inline-flex items-center justify-center rounded-full bg-secondary px-7 py-3.5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[#edd3c1]"
              >
                How FSRS works
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Single-Plan Pricing */}
      <section
        id="pricing"
        aria-labelledby="pricing-heading"
        className="mx-auto w-full max-w-[1200px] px-6 py-12 sm:py-20"
      >
        <div className="grid gap-12 rounded-[28px] border border-border bg-[#FFFBF5] p-8 sm:p-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <h2
              id="pricing-heading"
              className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              One plan. Always free.
            </h2>
            <p className="mt-6 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              Always
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-7xl leading-none font-bold tracking-tight text-foreground sm:text-[96px]">
                $0
              </span>
              <span className="text-xl font-medium text-muted-foreground">/month</span>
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
                Open Ebbflow
              </Link>
              <Link
                to="/how-fsrs-works"
                className="text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
              >
                How FSRS works →
              </Link>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Free forever for local study in your browser · Opt-in cloud sync planned
              later.
            </p>
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="mx-auto w-full max-w-[960px] px-6 pt-14 pb-28 sm:pt-20 sm:pb-36"
      >
        <h2
          id="faq-heading"
          className="text-center font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl"
        >
          Frequently asked questions
        </h2>
        <div className="mt-10 divide-y divide-border rounded-[24px] border border-border bg-card px-6 sm:px-10">
          {FAQ.map((item) => (
            <details key={item.question} className="group py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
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
      </section>
    </>
  )
}
