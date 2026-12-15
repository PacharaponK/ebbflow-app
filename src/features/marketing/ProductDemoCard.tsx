import { useState, type FormEvent } from 'react'
import { ArrowUp, Check, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'

type DemoMode = 'studio' | 'review'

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

const FIRST_SUGGESTION: SuggestionItem = {
  id: 'medicine',
  category: 'การแพทย์',
  badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8]',
  prompt: 'เส้นประสาทสมองและช่องเปิดกะโหลกศีรษะ',
  front: 'เส้นประสาทสมองคู่ที่ 7 (Facial nerve) ออกจากกะโหลกผ่านช่องใด?',
  back: 'Stylomastoid foramen — ควบคุมกล้ามเนื้อแสดงสีหน้า',
  interval: '4 วัน',
  stability: '4.1 วัน',
}

const SUGGESTIONS: readonly SuggestionItem[] = [
  FIRST_SUGGESTION,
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
]

const ALT_FORMATS = [
  {
    label: 'นำเข้า .apkg',
    prompt: 'นำเข้าสำรับ Anki .apkg พร้อมประวัติการทบทวนเดิม',
    front: 'แผนพัฒนา: แปลงการ์ดและประวัติเดิมสู่ค่าเสถียรภาพ FSRS-6',
    back: 'ยังไม่พร้อมใช้งาน — ระหว่างนี้เริ่มจากสำรับพร้อมใช้งานหรือสร้างการ์ดเองได้',
    interval: 'เร็ว ๆ นี้',
  },
  {
    label: 'นำเข้า CSV',
    prompt: 'สร้างสำรับจากไฟล์ CSV: ด้านหน้า, ด้านหลัง, แท็ก',
    front: 'แผนพัฒนา: อ่านด้านหน้า ด้านหลัง และแท็กในเบราว์เซอร์',
    back: 'ยังไม่พร้อมใช้งาน — จะบันทึกไว้ในเครื่องของคุณ ไม่อัปโหลดขึ้นอินเทอร์เน็ต',
    interval: 'เร็ว ๆ นี้',
  },
  {
    label: 'สมการ LaTeX',
    prompt: 'ทฤษฎีบทของเบส์พร้อมสมการ LaTeX',
    front: 'แผนพัฒนา: แสดงสมการอย่าง P(A | B) = P(B | A) · P(A) / P(B) ให้อ่านง่าย',
    back: 'ยังไม่พร้อมใช้งาน — ตอนนี้รองรับการ์ดพื้นฐาน ไป-กลับ และเติมคำ',
    interval: 'เร็ว ๆ นี้',
  },
] as const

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

const FIRST_REVIEW_CARD: ReviewCard = {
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
}

const REVIEW_CARDS: readonly ReviewCard[] = [
  FIRST_REVIEW_CARD,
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
]

export function ProductDemoCard() {
  const [mode, setMode] = useState<DemoMode>('studio')
  const [inputValue, setInputValue] = useState('')
  const [selectedCard, setSelectedCard] = useState<{
    category: string
    front: string
    back: string
    interval: string
  }>({
    category: FIRST_SUGGESTION.category,
    front: FIRST_SUGGESTION.front,
    back: FIRST_SUGGESTION.back,
    interval: FIRST_SUGGESTION.interval,
  })

  const [reviewIndex, setReviewIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [lastRated, setLastRated] = useState<string | null>(null)

  const currentReview = REVIEW_CARDS[reviewIndex] ?? FIRST_REVIEW_CARD

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = inputValue.trim()
    if (!trimmed) return
    setSelectedCard({
      category: 'การ์ดใหม่',
      front: trimmed,
      back: 'จัดตารางทบทวนอัตโนมัติด้วย FSRS-7 ที่เป้าหมายการจำ 90%',
      interval: '3 วัน',
    })
  }

  function handleSuggestionClick(item: SuggestionItem) {
    setInputValue(item.prompt)
    setSelectedCard({
      category: item.category,
      front: item.front,
      back: item.back,
      interval: item.interval,
    })
  }

  function handleRate(ratingLabel: string, nextInterval: string) {
    setLastRated(`${ratingLabel} -> ${nextInterval}`)
    setRevealed(false)
    setReviewIndex((prev) => (prev + 1) % REVIEW_CARDS.length)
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
        <div className="card-tactile relative z-10 rounded-[24px] border border-border-strong bg-card p-6 transition-all duration-200 sm:p-10">
          {mode === 'studio' ? (
            <div className="flex flex-col items-center">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                ตัวอย่างการใช้งานแบบโต้ตอบ
              </p>
              <h2 className="mt-2 text-center font-display text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-3xl">
                คุณอยากจดจำเรื่องอะไร?
              </h2>

              <form onSubmit={handleSubmit} className="mt-6 w-full max-w-2xl">
                <label htmlFor="ebbflow-demo-prompt" className="sr-only">
                  พิมพ์คำถามหรือหัวข้อแฟลชการ์ด
                </label>
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-3 transition-colors focus-within:border-foreground/40 sm:flex-row sm:items-center sm:pl-5">
                  <input
                    id="ebbflow-demo-prompt"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="พิมพ์คำถาม วางโน้ต หรือเลือกตัวอย่างสำรับด้านล่าง..."
                    className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-ink-faint sm:text-base"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <span>ดูตัวอย่างการ์ด</span>
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </form>

              {/* แถบตัวอย่างการ์ดแบบเรียลไทม์ */}
              <div className="mt-4 flex w-full max-w-2xl flex-col justify-between gap-3 rounded-2xl border border-l-4 border-border-strong border-l-kage-blue bg-[#FFFDF9] px-4 py-3.5 shadow-[0_2px_0_rgba(46,10,46,0.05)] sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-kage-blue">
                      {selectedCard.category}
                    </span>
                    <span className="text-xs text-ink-faint">·</span>
                    <span className="text-xs text-muted-foreground">
                      ช่วงเวลารอบแรก (ดี): {selectedCard.interval}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-foreground">
                    {selectedCard.front}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {selectedCard.back}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center self-start rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground sm:self-center">
                  เป้าหมาย 90%
                </span>
              </div>

              {/* การ์ดคำแนะนำ 3 ใบ */}
              <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSuggestionClick(item)}
                    className="group flex flex-col items-start gap-2.5 rounded-2xl border border-border-strong/80 bg-[#FFFDF9] p-4 text-left shadow-[0_2px_0_rgba(46,10,46,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/35 hover:shadow-[0_6px_14px_-8px_rgba(46,10,46,0.22)]"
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
                      ค่าเสถียรภาพตั้งต้น {item.stability}
                    </span>
                  </button>
                ))}
              </div>

              {/* แถวทางลัดนำเข้าไฟล์และรูปแบบอื่น */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-5 text-xs text-muted-foreground">
                <span>รูปแบบที่กำลังพัฒนา (เร็ว ๆ นี้):</span>
                {ALT_FORMATS.map((alt) => (
                  <button
                    key={alt.label}
                    type="button"
                    onClick={() => {
                      setInputValue(alt.prompt)
                      setSelectedCard({
                        category: alt.label,
                        front: alt.front,
                        back: alt.back,
                        interval: alt.interval,
                      })
                    }}
                    className="rounded-full bg-[#FAF7F2] px-3 py-1 font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    {alt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-full bg-[#A78BFA]/20 px-2.5 py-0.5 text-xs font-semibold text-[#5B35B8]">
                    {currentReview.tag}
                  </span>
                  <span className="text-sm font-medium text-foreground">
                    {currentReview.deck}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    ใบที่ {reviewIndex + 1} จาก {REVIEW_CARDS.length}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded-full border border-border px-2.5 py-1 text-foreground">
                    S {currentReview.stability}
                  </span>
                  <span className="rounded-full bg-[#35C98E]/15 px-2.5 py-1 text-state-review-ink">
                    R {currentReview.recall}
                  </span>
                </div>
              </div>

              <div className="paper-ruled my-6 rounded-2xl border border-t-2 border-border-strong border-t-[#F06CA8]/50 bg-[#FFFDF9] px-6 py-8 text-center shadow-[0_4px_12px_-6px_rgba(46,10,46,0.14)] sm:py-10">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                  คำถาม
                </p>
                <p className="mx-auto mt-3 max-w-lg font-display text-xl leading-snug font-bold tracking-tight text-foreground sm:text-2xl">
                  {currentReview.prompt}
                </p>

                {revealed ? (
                  <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-border bg-[#FAF7F2] px-5 py-4">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                      คำตอบ
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-foreground sm:text-base">
                      {currentReview.answer}
                    </p>
                  </div>
                ) : (
                  <div className="mt-7">
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      เฉลยคำตอบ
                    </button>
                  </div>
                )}
              </div>

              <div className="border-t border-border pt-5">
                {revealed ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {currentReview.ratings.map((rating) => (
                      <button
                        key={rating.label}
                        type="button"
                        onClick={() => handleRate(rating.label, rating.next)}
                        className="flex flex-col items-center rounded-2xl border border-border-strong/80 bg-[#FAF7F2] px-3 py-2.5 shadow-[0_2px_0_rgba(46,10,46,0.1)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-secondary active:translate-y-0.5 active:shadow-none"
                      >
                        <span className="text-sm font-semibold text-foreground">
                          {rating.label}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {rating.next} · S→{rating.stabilityAfter}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {lastRated ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-state-review-ink">
                          <Check className="size-3.5" aria-hidden="true" />
                          จัดตารางใบก่อนหน้าแล้ว ({lastRated})
                        </span>
                      ) : (
                        'ลองนึกคำตอบในใจ แล้วประเมินความยากง่ายของการจำ'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewIndex(0)
                        setRevealed(false)
                        setLastRated(null)
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-foreground transition-colors hover:bg-secondary"
                    >
                      <RotateCcw className="size-3" aria-hidden="true" />
                      รีเซ็ตตัวอย่าง
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ปุ่มสลับโหมดด้านล่างการ์ด */}
      <div className="mt-7 flex justify-center">
        <fieldset
          aria-label="เลือกโหมดตัวอย่าง"
          className="relative grid w-[336px] min-w-0 grid-cols-2 rounded-full border border-border bg-card p-1"
        >
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-primary transition-transform duration-200 ease-out',
              mode === 'review' && 'translate-x-full',
            )}
          />
          <button
            type="button"
            aria-pressed={mode === 'studio'}
            onClick={() => setMode('studio')}
            className={cn(
              'relative z-10 rounded-full px-3 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm',
              mode === 'studio' ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            สตูดิโอสร้างการ์ด
          </button>
          <button
            type="button"
            aria-pressed={mode === 'review'}
            onClick={() => setMode('review')}
            className={cn(
              'relative z-10 rounded-full px-3 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm',
              mode === 'review' ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            เซสชันทบทวน
          </button>
        </fieldset>
      </div>
    </div>
  )
}
