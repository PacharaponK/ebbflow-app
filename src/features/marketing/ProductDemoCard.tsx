import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { RATINGS } from '@/db/types'
import {
  RATING_COLORS,
  RATING_HINTS,
  RATING_NAMES_BY_LOCALE,
} from '@/features/cards/labels'
import { type Locale, setLocale, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface SuggestionItem {
  id: string
  category: string
  badgeClass: string
  front: string
  back: string
}

const SUGGESTIONS_BY_LOCALE: Record<Locale, readonly SuggestionItem[]> = {
  th: [
    {
      id: 'medicine',
      category: 'การแพทย์',
      badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8]',
      front: 'เส้นประสาทสมองคู่ที่ 7 (Facial nerve) ออกจากกะโหลกผ่านช่องใด?',
      back: 'Stylomastoid foramen — ควบคุมกล้ามเนื้อแสดงสีหน้า',
    },
    {
      id: 'languages',
      category: 'ภาษา',
      badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C]',
      front: '記憶 (きおく) · [0] — มีความหมายว่าอะไร?',
      back: 'ความทรงจำ, การจดจำ — ออกเสียงราบ (Heiban)',
    },
    {
      id: 'cs',
      category: 'วิทยาการคอมพิวเตอร์',
      badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
      front: 'Time complexity ของ Dijkstra เมื่อใช้ Binary heap คือเท่าใด?',
      back: 'O((V + E) log V) สำหรับกราฟที่น้ำหนักเส้นเชื่อมไม่ติดลบ',
    },
  ],
  en: [
    {
      id: 'medicine',
      category: 'Medicine',
      badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8]',
      front: 'Which foramen does cranial nerve VII (Facial nerve) exit through?',
      back: 'Stylomastoid foramen — innervates muscles of facial expression',
    },
    {
      id: 'languages',
      category: 'Languages',
      badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C]',
      front: '記憶 (きおく) · [0] — what does it mean?',
      back: 'Memory, recollection — flat pitch accent (Heiban)',
    },
    {
      id: 'cs',
      category: 'Computer Science',
      badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
      front: "What is Dijkstra's time complexity with a binary heap?",
      back: 'O((V + E) log V) for graphs with non-negative edge weights',
    },
  ],
}

const REVIEW_CARDS_BY_LOCALE = {
  th: [
    {
      deck: 'ภาษาอังกฤษ',
      prompt: 'house แปลว่าอะไร?',
      answer: 'บ้าน',
      next: ['10 นาที', '8 วัน', '18 วัน', '34 วัน'],
    },
    {
      deck: 'คณิตศาสตร์',
      prompt: '6 × 7 เท่ากับเท่าไร?',
      answer: '42',
      next: ['10 นาที', '4 วัน', '9 วัน', '16 วัน'],
    },
    {
      deck: 'ภูมิศาสตร์',
      prompt: 'เมืองหลวงของญี่ปุ่นคือเมืองอะไร?',
      answer: 'โตเกียว',
      next: ['15 นาที', '12 วัน', '26 วัน', '48 วัน'],
    },
  ],
  en: [
    {
      deck: 'Spanish',
      prompt: 'What does “casa” mean?',
      answer: 'House',
      next: ['10m', '8d', '18d', '34d'],
    },
    {
      deck: 'Math',
      prompt: 'What is 6 × 7?',
      answer: '42',
      next: ['10m', '4d', '9d', '16d'],
    },
    {
      deck: 'Geography',
      prompt: 'What is the capital of Japan?',
      answer: 'Tokyo',
      next: ['15m', '12d', '26d', '48d'],
    },
  ],
} as const

export function ProductDemoCard() {
  const { locale, t } = useT()
  const suggestions = SUGGESTIONS_BY_LOCALE[locale]
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [step, setStep] = useState<'edit' | 'question' | 'answer'>('edit')

  const previewRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (step === 'question') previewRef.current?.focus()
  }, [step])

  const importLinks = [
    {
      label: t('นำเข้า .apkg', 'Import .apkg'),
      description: t(
        'นำเข้าสำรับ Anki พร้อมรูปภาพ เสียง และประวัติการทบทวนเดิม',
        'Import Anki packages with images, audio, and review history',
      ),
      to: '/app/import',
    },
    {
      label: t('นำเข้า CSV', 'Import CSV'),
      description: t(
        'อ่านคอลัมน์ด้านหน้า ด้านหลัง และแท็กในเบราว์เซอร์',
        'Map front, back, and tag columns directly in your browser',
      ),
      to: '/app/import',
    },
  ]

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-3 -bottom-2.5 rounded-[24px] border border-border-strong bg-[#EFE0CE]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-1.5 -bottom-1.5 rounded-[24px] border border-border-strong bg-[#F7EBDC]"
        />
        <div className="relative z-10 rounded-2xl border border-border-strong bg-card p-4 sm:p-8">
          <div className="flex flex-col items-center">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground">
              {t(
                'ทดลองสร้างการ์ดที่นี่ได้โดยไม่บันทึกข้อมูล',
                'Try making a card here without saving any data.',
              )}
            </p>
            <h2 className="mt-2 text-center font-display text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-3xl">
              {t('คุณอยากจดจำเรื่องอะไร?', 'What do you want to remember?')}
            </h2>

            {step === 'edit' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setStep('question')
                }}
                className="mt-4 w-full max-w-2xl"
              >
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {t('ลองใช้ตัวอย่าง', 'Try an example')}
                  </span>
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setFront(item.front)
                        setBack(item.back)
                      }}
                      className={cn(
                        'min-h-10 rounded-full px-3 text-sm font-medium hover:underline',
                        item.badgeClass,
                      )}
                    >
                      {item.category}
                    </button>
                  ))}
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-semibold">
                    {t('ด้านหน้า · คำถาม', 'Front · Question')}
                    <input
                      required
                      value={front}
                      onChange={(e) => setFront(e.target.value)}
                      placeholder={t('เช่น apple แปลว่าอะไร?', 'What is 2 + 3?')}
                      className="mt-1.5 w-full rounded-xl border border-border-strong bg-background px-3 py-3 text-base font-normal"
                    />
                  </label>
                  <label className="text-sm font-semibold">
                    {t('ด้านหลัง · คำตอบ', 'Back · Answer')}
                    <input
                      required
                      value={back}
                      onChange={(e) => setBack(e.target.value)}
                      placeholder={t('เช่น แอปเปิล', '5')}
                      className="mt-1.5 w-full rounded-xl border border-border-strong bg-background px-3 py-3 text-base font-normal"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={!front.trim() || !back.trim()}
                  className="mt-4 w-full rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {t('ลองทบทวนการ์ดใบนี้', 'Try this card')}
                </button>
              </form>
            ) : (
              <section
                ref={previewRef}
                tabIndex={-1}
                aria-label={t('ตัวอย่างการ์ด', 'Card preview')}
                className="mt-5 w-full max-w-2xl rounded-xl bg-muted p-4 text-center wrap-anywhere"
              >
                <p className="text-lg font-semibold">{front}</p>
                <div aria-live="polite">
                  {step === 'answer' && (
                    <p className="mt-3 border-t border-border pt-3">{back}</p>
                  )}
                </div>
                <button
                  type="button"
                  aria-expanded={step === 'answer'}
                  onClick={() => setStep(step === 'answer' ? 'question' : 'answer')}
                  className="mt-4 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {step === 'answer'
                    ? t('ซ่อนคำตอบ', 'Hide answer')
                    : t('แสดงคำตอบ', 'Show answer')}
                </button>
                <button
                  type="button"
                  className="px-4 py-3 text-sm underline"
                  onClick={() => setStep('edit')}
                >
                  {t('แก้ไขการ์ด', 'Edit card')}
                </button>
              </section>
            )}

            <div className="mt-6 flex w-full flex-col items-center gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                <span>{t('พร้อมใช้งานจริงในแอป:', 'Available now in the app:')}</span>
                {importLinks.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setLocale(locale)}
                    title={item.description}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-[#FAF7F2] px-3 py-1 font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </Link>
                ))}
              </div>
              <p className="text-center text-muted-foreground">
                {t(
                  'ในแอปจริงรองรับการสร้างสำรับ เก็บข้อมูลในเครื่อง ปรับน้ำหนัก FSRS และนำเข้าไฟล์ .apkg / CSV',
                  'In the full app you can create decks, store data locally, optimise FSRS weights, and import .apkg or CSV files.',
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ReviewDemo() {
  const { locale, t } = useT()
  const reviewCards = REVIEW_CARDS_BY_LOCALE[locale]
  const [reviewIndex, setReviewIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [lastRated, setLastRated] = useState<string | null>(null)
  const reveal = useRef<HTMLButtonElement>(null)
  const currentReview = reviewCards[reviewIndex] ?? reviewCards[0]!

  return (
    <section
      aria-label={t('ลองทบทวนการ์ด', 'Try a review')}
      className="relative min-w-0 rounded-2xl border border-border-strong bg-card p-4 shadow-[0_8px_0_-2px_var(--eb-bg-rail),0_9px_0_-2px_var(--eb-border-strong)] sm:p-7"
    >
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {t('การ์ดตัวอย่าง', 'Sample card')} · {currentReview.deck}
        </span>
        <span className="shrink-0 tabular-nums">
          {reviewIndex + 1} / {reviewCards.length}
        </span>
      </div>
      <div aria-live="polite">
        <p className="my-5 font-display text-xl leading-relaxed font-bold text-balance sm:text-2xl">
          {currentReview.prompt}
        </p>
        {revealed && (
          <p className="mb-4 border-t border-border pt-4 leading-relaxed">
            {currentReview.answer}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          ref={reveal}
          type="button"
          aria-expanded={revealed}
          onClick={() => setRevealed(!revealed)}
          className={cn(
            'rounded-xl py-3 text-sm font-semibold',
            revealed
              ? 'text-muted-foreground underline underline-offset-4'
              : 'w-full bg-primary text-primary-foreground hover:bg-primary/90',
          )}
        >
          {revealed ? t('ซ่อนคำตอบ', 'Hide answer') : t('แสดงคำตอบ', 'Show answer')}
        </button>
      </div>
      {revealed && (
        <fieldset className="grid min-w-0 grid-cols-4 gap-1 sm:gap-2">
          <legend className="mb-2 text-sm">
            {t(
              'จำได้แค่ไหน? ลองเลือกเพื่อดูรอบถัดไป',
              'Rate your recall to see the next review.',
            )}
          </legend>
          {RATINGS.map((rating, index) => (
            <button
              key={rating}
              type="button"
              onClick={() => {
                setLastRated(
                  `${RATING_NAMES_BY_LOCALE[locale][rating]} · ${t('ทบทวนอีก', 'Review in')} ${currentReview.next[index]}`,
                )
                setRevealed(false)
                setReviewIndex((reviewIndex + 1) % reviewCards.length)
                reveal.current?.focus()
              }}
              className={cn(
                'flex flex-col items-center rounded-xl border py-2 text-sm font-semibold',
                RATING_COLORS[rating],
              )}
            >
              {RATING_NAMES_BY_LOCALE[locale][rating]}
              <span className="text-xs font-normal text-muted-foreground">
                {RATING_HINTS[locale][rating]}
              </span>
              <span className="text-xs font-normal">{currentReview.next[index]}</span>
            </button>
          ))}
        </fieldset>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <output>
          {lastRated ? (
            <>
              <Check className="inline size-4 text-state-review-ink" aria-hidden="true" />{' '}
              {lastRated}
            </>
          ) : (
            t('ทดลองได้โดยไม่บันทึกข้อมูล', 'Try it without saving any data')
          )}
        </output>
        <button
          type="button"
          onClick={() => {
            setReviewIndex(0)
            setRevealed(false)
            setLastRated(null)
          }}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 hover:bg-secondary"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          {t('รีเซ็ตตัวอย่าง', 'Reset demo')}
        </button>
      </div>
    </section>
  )
}
