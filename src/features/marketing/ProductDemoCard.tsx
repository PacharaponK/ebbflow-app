import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUp, Check, RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { type Locale, setLocale, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface SuggestionItem {
  id: string
  category: string
  badgeClass: string
  prompt: string
  front: string
  back: string
  interval: string
  stability: string
}

const SUGGESTIONS_BY_LOCALE: Record<Locale, readonly SuggestionItem[]> = {
  th: [
    {
      id: 'medicine',
      category: 'การแพทย์',
      badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8]',
      prompt: 'เส้นประสาทสมองและช่องเปิดกะโหลกศีรษะ',
      front: 'เส้นประสาทสมองคู่ที่ 7 (Facial nerve) ออกจากกะโหลกผ่านช่องใด?',
      back: 'Stylomastoid foramen — ควบคุมกล้ามเนื้อแสดงสีหน้า',
      interval: '4 วัน',
      stability: '4.1 วัน',
    },
    {
      id: 'languages',
      category: 'ภาษา',
      badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C]',
      prompt: 'คันจิ JLPT N3 พร้อมระดับเสียงสูง-ต่ำ (Pitch Accent)',
      front: '記憶 (きおく) · [0] — มีความหมายว่าอะไร?',
      back: 'ความทรงจำ, การจดจำ — ออกเสียงราบ (Heiban)',
      interval: '6 วัน',
      stability: '6.2 วัน',
    },
    {
      id: 'cs',
      category: 'วิทยาการคอมพิวเตอร์',
      badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
      prompt: 'อัลกอริทึมกราฟและการวิเคราะห์ Big-O',
      front: 'Time complexity ของ Dijkstra เมื่อใช้ Binary heap คือเท่าใด?',
      back: 'O((V + E) log V) สำหรับกราฟที่น้ำหนักเส้นเชื่อมไม่ติดลบ',
      interval: '9 วัน',
      stability: '9.4 วัน',
    },
  ],
  en: [
    {
      id: 'medicine',
      category: 'Medicine',
      badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8]',
      prompt: 'Cranial nerves & skull foramina',
      front: 'Which foramen does cranial nerve VII (Facial nerve) exit through?',
      back: 'Stylomastoid foramen — innervates muscles of facial expression',
      interval: '4 days',
      stability: '4.1 days',
    },
    {
      id: 'languages',
      category: 'Languages',
      badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C]',
      prompt: 'JLPT N3 Kanji with pitch accent',
      front: '記憶 (きおく) · [0] — what does it mean?',
      back: 'Memory, recollection — flat pitch accent (Heiban)',
      interval: '6 days',
      stability: '6.2 days',
    },
    {
      id: 'cs',
      category: 'Computer Science',
      badgeClass: 'bg-[#F5A63B]/20 text-state-learn-ink',
      prompt: 'Graph algorithms & Big-O analysis',
      front: "What is Dijkstra's time complexity with a binary heap?",
      back: 'O((V + E) log V) for graphs with non-negative edge weights',
      interval: '9 days',
      stability: '9.4 days',
    },
  ],
}

interface ReviewCard {
  id: string
  deck: string
  tag: string
  prompt: string
  answer: string
  stability: string
  recall: string
  ratings: { label: string; next: string; stabilityAfter: string }[]
}

const REVIEW_CARDS_BY_LOCALE: Record<Locale, readonly ReviewCard[]> = {
  th: [
    {
      id: 'ebbinghaus',
      deck: 'วิทยาศาสตร์ความจำ',
      tag: 'FSRS-6',
      prompt: 'ในโมเดล FSRS ค่าเสถียรภาพ (Stability: S) หมายถึงช่วงเวลากี่วัน?',
      answer: 'ระยะเวลาที่โอกาสจำได้ (Retrievability) ลดลงจาก 100% เหลือ 90% หลังการทบทวน',
      stability: '14.0 วัน',
      recall: '90%',
      ratings: [
        { label: 'ทวนใหม่', next: '10 นาที', stabilityAfter: '2.1 วัน' },
        { label: 'ยาก', next: '8 วัน', stabilityAfter: '19.4 วัน' },
        { label: 'ดี', next: '18 วัน', stabilityAfter: '29.2 วัน' },
        { label: 'ง่าย', next: '34 วัน', stabilityAfter: '45.0 วัน' },
      ],
    },
    {
      id: 'kanji',
      deck: 'JLPT N3 แกนหลัก',
      tag: 'ภาษา',
      prompt: '復習 (ふくしゅう) — ทายความหมายและเสียงอ่าน',
      answer: 'การทบทวนบทเรียน · ฟุ-คุ-ชู [0]',
      stability: '6.5 วัน',
      recall: '91%',
      ratings: [
        { label: 'ทวนใหม่', next: '10 นาที', stabilityAfter: '1.4 วัน' },
        { label: 'ยาก', next: '4 วัน', stabilityAfter: '9.1 วัน' },
        { label: 'ดี', next: '9 วัน', stabilityAfter: '14.8 วัน' },
        { label: 'ง่าย', next: '16 วัน', stabilityAfter: '23.0 วัน' },
      ],
    },
    {
      id: 'anatomy',
      deck: 'ประสาทกายวิภาคศาสตร์',
      tag: 'การแพทย์',
      prompt: 'โครงสร้างใดแยกแอ่งกะโหลกศีรษะส่วนหน้าและส่วนกลางออกจากกัน?',
      answer: 'ปีกเล็กของกระดูกสฟีนอยด์ (Lesser wings of the sphenoid bone)',
      stability: '21.3 วัน',
      recall: '89%',
      ratings: [
        { label: 'ทวนใหม่', next: '15 นาที', stabilityAfter: '3.2 วัน' },
        { label: 'ยาก', next: '12 วัน', stabilityAfter: '27.5 วัน' },
        { label: 'ดี', next: '26 วัน', stabilityAfter: '41.0 วัน' },
        { label: 'ง่าย', next: '48 วัน', stabilityAfter: '62.4 วัน' },
      ],
    },
  ],
  en: [
    {
      id: 'ebbinghaus',
      deck: 'Memory Science',
      tag: 'FSRS-6',
      prompt: 'In FSRS, what duration does Stability (S) represent?',
      answer:
        'The number of days it takes for recall probability (Retrievability) to fall from 100% to 90%.',
      stability: '14.0d',
      recall: '90%',
      ratings: [
        { label: 'Again', next: '10m', stabilityAfter: '2.1d' },
        { label: 'Hard', next: '8d', stabilityAfter: '19.4d' },
        { label: 'Good', next: '18d', stabilityAfter: '29.2d' },
        { label: 'Easy', next: '34d', stabilityAfter: '45.0d' },
      ],
    },
    {
      id: 'kanji',
      deck: 'JLPT N3 Core',
      tag: 'Languages',
      prompt: '復習 (ふくしゅう) — recall meaning and reading',
      answer: 'Review of learned material · fu-ku-shuu [0]',
      stability: '6.5d',
      recall: '91%',
      ratings: [
        { label: 'Again', next: '10m', stabilityAfter: '1.4d' },
        { label: 'Hard', next: '4d', stabilityAfter: '9.1d' },
        { label: 'Good', next: '9d', stabilityAfter: '14.8d' },
        { label: 'Easy', next: '16d', stabilityAfter: '23.0d' },
      ],
    },
    {
      id: 'anatomy',
      deck: 'Neuroanatomy',
      tag: 'Medicine',
      prompt: 'Which structure separates the anterior and middle cranial fossae?',
      answer: 'Lesser wings of the sphenoid bone',
      stability: '21.3d',
      recall: '89%',
      ratings: [
        { label: 'Again', next: '15m', stabilityAfter: '3.2d' },
        { label: 'Hard', next: '12d', stabilityAfter: '27.5d' },
        { label: 'Good', next: '26d', stabilityAfter: '41.0d' },
        { label: 'Easy', next: '48d', stabilityAfter: '62.4d' },
      ],
    },
  ],
}

export function ProductDemoCard() {
  const { locale, t } = useT()
  const suggestions = SUGGESTIONS_BY_LOCALE[locale]
  const firstSuggestion = suggestions[0]!

  const [inputValue, setInputValue] = useState('')
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<string>(
    firstSuggestion.id,
  )
  const [customFront, setCustomFront] = useState<string | null>(null)

  const activeSuggestion =
    suggestions.find((item) => item.id === selectedSuggestionId) ?? firstSuggestion
  const selectedCard = customFront
    ? {
        category: t('การ์ดใหม่', 'New card'),
        front: customFront,
        back: t(
          'จัดตารางทบทวนอัตโนมัติด้วย FSRS-7 ที่เป้าหมายการจำ 90%',
          'Automatically scheduled with FSRS-7 at 90% target retention',
        ),
        interval: t('3 วัน', '3 days'),
      }
    : {
        category: activeSuggestion.category,
        front: activeSuggestion.front,
        back: activeSuggestion.back,
        interval: activeSuggestion.interval,
      }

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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = inputValue.trim()
    if (!trimmed) return
    setCustomFront(trimmed)
  }

  function handleSuggestionClick(item: SuggestionItem) {
    setInputValue(item.prompt)
    setCustomFront(null)
    setSelectedSuggestionId(item.id)
  }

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
                'ตัวอย่างการใช้งานแบบโต้ตอบ · จำลองบนหน้าแรกเท่านั้น (ไม่บันทึกข้อมูลลงเครื่อง)',
                'Interactive preview · simulated here only (not saved to your device)',
              )}
            </p>
            <h2 className="mt-2 text-center font-display text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-3xl">
              {t('คุณอยากจดจำเรื่องอะไร?', 'What do you want to remember?')}
            </h2>

            <form onSubmit={handleSubmit} className="mt-6 w-full max-w-2xl">
              <label htmlFor="ebbflow-demo-prompt" className="sr-only">
                {t('พิมพ์คำถามหรือหัวข้อแฟลชการ์ด', 'Enter a flashcard question or topic')}
              </label>
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30 sm:flex-row sm:items-center sm:pl-5">
                <input
                  id="ebbflow-demo-prompt"
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={t(
                    'พิมพ์คำถาม วางโน้ต หรือเลือกตัวอย่างสำรับด้านล่าง...',
                    'Type a question, paste a note, or pick a sample deck below...',
                  )}
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-ink-faint sm:text-base"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span>{t('ดูตัวอย่างการ์ด', 'Preview card')}</span>
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
              </div>
            </form>

            <div className="mt-4 flex w-full max-w-2xl flex-col justify-between gap-3 rounded-xl bg-muted px-4 py-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-state-new-ink">
                    {selectedCard.category}
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">
                    {t(
                      `ช่วงเวลารอบแรก (ดี): ${selectedCard.interval.replace(' ', '\u00a0')}`,
                      `First interval (Good): ${selectedCard.interval.replace(' ', '\u00a0')}`,
                    )}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium wrap-anywhere text-foreground">
                  {selectedCard.front}
                </p>
                <p className="mt-0.5 text-xs wrap-anywhere text-muted-foreground">
                  {selectedCard.back}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center self-start rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground sm:self-center">
                {t('เป้าหมาย 90%', '90% target')}
              </span>
            </div>

            <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSuggestionClick(item)}
                  className="group flex flex-col items-start gap-2.5 rounded-2xl border border-border-strong/80 bg-[#FFFDF9] p-4 text-left shadow-[0_2px_0_rgba(46,10,46,0.04)] transition-colors hover:border-foreground/35 hover:bg-secondary"
                >
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                      item.badgeClass,
                    )}
                  >
                    {item.category}
                  </span>
                  <span className="text-sm leading-relaxed font-medium text-foreground">
                    {item.prompt}
                  </span>
                  <span className="mt-auto text-xs text-muted-foreground">
                    {t(
                      `ค่าเสถียรภาพตั้งต้น ${item.stability}`,
                      `Initial stability ${item.stability}`,
                    )}
                  </span>
                </button>
              ))}
            </div>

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
          {revealed ? t('ซ่อนคำตอบ', 'Hide answer') : t('เฉลยคำตอบ', 'Show answer')}
        </button>
        {revealed && (
          <span className="text-xs text-muted-foreground">
            S {currentReview.stability} · R {currentReview.recall}
          </span>
        )}
      </div>
      {revealed && (
        <fieldset className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
          <legend className="mb-2 text-sm">
            {t(
              'จำได้แค่ไหน? ลองเลือกเพื่อดูรอบถัดไป',
              'Rate your recall to see the next review.',
            )}
          </legend>
          {currentReview.ratings.map((rating) => (
            <button
              key={rating.label}
              type="button"
              onClick={() => {
                setLastRated(
                  `${rating.label} · ${t('ทบทวนอีก', 'Review in')} ${rating.next} · S ${rating.stabilityAfter}`,
                )
                setRevealed(false)
                setReviewIndex((reviewIndex + 1) % reviewCards.length)
                reveal.current?.focus()
              }}
              className="flex flex-col items-center rounded-xl border border-border-strong py-2 text-sm font-semibold hover:bg-secondary"
            >
              {rating.label}
              <span className="text-xs font-normal text-muted-foreground">
                {rating.next}
              </span>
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
