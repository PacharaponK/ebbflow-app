import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { RichContent } from '@/components/RichContent'
import type { Note } from '@/db/types'
import { secondaryButton } from '@/features/app-shell/styles'
import { clozeNumbers, renderCloze } from '@/lib/cloze'
import { textToHtml } from '@/lib/html'
import { cn } from '@/lib/utils'

/** An example note: plain text for the two fields (Front/Back, or a cloze's Text/Extra). */
interface NoteExample {
  title: string
  first: string
  second?: string
}

const EXAMPLES: Record<Note['type'], NoteExample[]> = {
  basic: [
    { title: 'คำศัพท์', first: 'ephemeral', second: 'อยู่ได้ไม่นาน ชั่วครู่' },
    {
      title: 'คำถามพร้อมสมการ',
      first: 'อนุพันธ์ของ \\(x^2\\) คืออะไร',
      second: '\\(2x\\)',
    },
  ],
  'basic-reversed': [
    { title: 'ทวนได้ทั้งสองทาง', first: 'แมว', second: 'cat' },
    { title: 'ตัวย่อ', first: 'DNA', second: 'กรดดีออกซีไรโบนิวคลีอิก' },
  ],
  cloze: [
    { title: 'ซ่อน 1 คำ', first: 'เมืองหลวงของญี่ปุ่นคือ {{c1::โตเกียว}}' },
    {
      title: 'ใส่คำใบ้ในช่องว่าง',
      first: 'น้ำเดือดที่ {{c1::100::ตัวเลข}} องศาเซลเซียส',
      second: 'ที่ความดัน 1 บรรยากาศ',
    },
    {
      title: 'หลายช่อง ได้หลายการ์ด',
      first: '{{c1::ไมโทคอนเดรีย}} เป็นแหล่งผลิต {{c2::ATP}} ของเซลล์',
    },
    {
      title: 'หลายคำในการ์ดเดียวกัน (เลขเดียวกัน)',
      first: 'ธงชาติไทยมีสี {{c1::แดง}} {{c1::ขาว}} และ {{c1::น้ำเงิน}}',
    },
    {
      title: 'ซ่อนส่วนหนึ่งของสมการ',
      first: 'พื้นที่วงกลมคือ \\(A = {{c1::\\pi r^2}}\\)',
    },
  ],
}

/** Common maths, shown as typed and as drawn. */
const MATH_SNIPPETS = [
  { tex: '\\(x^2\\)', label: 'ยกกำลัง' },
  { tex: '\\(x_1\\)', label: 'ตัวห้อย' },
  { tex: '\\(\\frac{a}{b}\\)', label: 'เศษส่วน' },
  { tex: '\\(\\sqrt{x}\\)', label: 'รากที่สอง' },
  { tex: '\\(\\pi, \\alpha, \\beta\\)', label: 'อักษรกรีก' },
  { tex: '\\(\\le \\ge \\ne\\)', label: 'เปรียบเทียบ' },
  { tex: '\\[\\sum_{i=1}^{n} i\\]', label: 'สมการบรรทัดเดี่ยว' },
] as const

const TYPE_INTROS: Record<Note['type'], string> = {
  basic: 'เห็นด้านหน้า แล้วนึกคำตอบที่อยู่ด้านหลัง ได้ 1 การ์ด',
  'basic-reversed': 'ได้ 2 การ์ด: หน้าไปหลัง และหลังไปหน้า เหมาะกับคำศัพท์',
  cloze: 'ครอบคำที่จะซ่อนด้วย {{c1::…}} หรือเลือกคำแล้วกด "ซ่อนคำ" เลขในช่องบอกว่าอยู่การ์ดไหน',
}

const codeClass =
  'block rounded-xl bg-muted px-3 py-2 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap text-foreground'

/** What one example looks like as cards. */
function ExampleCards({ type, example }: { type: Note['type']; example: NoteExample }) {
  const first = textToHtml(example.first)
  const second = textToHtml(example.second ?? '')
  if (type === 'cloze') {
    return (
      <ul className="grid gap-1.5">
        {clozeNumbers(first).map((n) => (
          <li key={n} className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-xs text-muted-foreground">การ์ด {n}</span>
            <RichContent html={renderCloze(first, n, 'front')} />
          </li>
        ))}
      </ul>
    )
  }
  const sides =
    type === 'basic-reversed'
      ? [
          [first, second],
          [second, first],
        ]
      : [[first, second]]
  return (
    <ul className="grid gap-1.5">
      {sides.map(([prompt, answer], index) => (
        <li key={index} className="flex flex-wrap items-baseline gap-x-2">
          <RichContent html={prompt ?? ''} />
          <span aria-label="คำตอบ" className="text-muted-foreground">
            →
          </span>
          <RichContent html={answer ?? ''} className="text-muted-foreground" />
        </li>
      ))}
    </ul>
  )
}

/**
 * "See examples" for the note editor: for the chosen type, what to type and how the cards
 * will look, a button that fills the (empty) fields with an example, and common maths.
 */
export function NoteExamples({
  type,
  canUse,
  onUse,
}: {
  type: Note['type']
  /** False when a field already has text; using an example never overwrites. */
  canUse: boolean
  onUse: (first: string, second: string) => void
}) {
  const mathHeadingId = useId()
  // Build the contents only once opened: they render maths, which would load KaTeX on
  // every deck page.
  const [open, setOpen] = useState(false)
  return (
    <details
      className="group mt-4 rounded-2xl border border-border bg-muted/20"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-foreground select-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="size-4 -rotate-90 text-muted-foreground transition-transform group-open:rotate-0"
        />
        ดูตัวอย่างการเขียน
      </summary>

      {open && (
        <div className="grid gap-4 px-4 pt-1 pb-4">
          <p className="text-sm text-muted-foreground">{TYPE_INTROS[type]}</p>

          <ul aria-label="ตัวอย่างโน้ต" className="grid gap-3 lg:grid-cols-2">
            {EXAMPLES[type].map((example) => (
              <li
                key={example.title}
                className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-4"
              >
                <h4 className="text-sm font-semibold text-foreground">{example.title}</h4>
                <div>
                  <p className="mb-1 text-xs text-muted-foreground">พิมพ์</p>
                  <code className={codeClass}>{example.first}</code>
                  {example.second && (
                    <code className={cn(codeClass, 'mt-1.5')}>{example.second}</code>
                  )}
                </div>
                <div>
                  <p className="mb-1 text-xs text-muted-foreground">บนการ์ด</p>
                  <ExampleCards type={type} example={example} />
                </div>
                <button
                  type="button"
                  className={cn(secondaryButton, 'mt-auto self-start text-xs')}
                  disabled={!canUse}
                  aria-label={`ใช้ตัวอย่าง: ${example.title}`}
                  onClick={() =>
                    onUse(textToHtml(example.first), textToHtml(example.second ?? ''))
                  }
                >
                  ใช้ตัวอย่างนี้
                </button>
              </li>
            ))}
          </ul>
          {!canUse && (
            <p className="-mt-2 text-xs text-muted-foreground">
              ใช้ตัวอย่างได้เมื่อช่องยังว่าง จะได้ไม่ทับข้อความที่พิมพ์ไว้
            </p>
          )}

          <section aria-labelledby={mathHeadingId}>
            <h4 id={mathHeadingId} className="text-sm font-semibold text-foreground">
              สมการที่ใช้บ่อย
            </h4>
            <p className="mt-0.5 text-xs text-muted-foreground">
              ใช้ได้ในทุกช่อง ครอบด้วย \( \) หรือกดปุ่ม Σ บนแถบเครื่องมือ
            </p>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MATH_SNIPPETS.map((snippet) => (
                <div
                  key={snippet.label}
                  className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2"
                >
                  <dt className="text-xs text-muted-foreground">{snippet.label}</dt>
                  <dd className="flex flex-wrap items-center justify-between gap-2">
                    <code className="font-mono text-[13px] text-foreground">
                      {snippet.tex}
                    </code>
                    <RichContent html={`<p>${snippet.tex}</p>`} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </details>
  )
}
