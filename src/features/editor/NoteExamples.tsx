import { Lightbulb, Sigma } from 'lucide-react'
import { useId, useState } from 'react'
import { RichContent } from '@/components/RichContent'
import type { Note } from '@/db/types'
import { secondaryButton } from '@/features/app-shell/styles'
import { clozeNumbers, renderCloze } from '@/lib/cloze'
import { isBlankHtml, textToHtml } from '@/lib/html'
import { cn } from '@/lib/utils'

/** An example note: plain text for the two fields (Front/Back, or a cloze's Text/Extra). */
interface NoteExample {
  /** Short name for the chip that picks it. */
  title: string
  /** One line on what this example teaches. */
  tip: string
  first: string
  second?: string
}

const EXAMPLES: Record<Note['type'], NoteExample[]> = {
  basic: [
    {
      title: 'คำศัพท์',
      tip: 'ด้านหน้าเป็นคำ ด้านหลังเป็นความหมาย',
      first: 'ephemeral',
      second: 'อยู่ได้ไม่นาน ชั่วครู่',
    },
    {
      title: 'มีสมการ',
      tip: 'ครอบสมการด้วย \\( \\) แล้วจะแสดงเป็นสูตรบนการ์ด',
      first: 'อนุพันธ์ของ \\(x^2\\) คืออะไร',
      second: '\\(2x\\)',
    },
  ],
  'basic-reversed': [
    {
      title: 'คำศัพท์',
      tip: 'ได้ทั้งการ์ดไทย → อังกฤษ และอังกฤษ → ไทย',
      first: 'แมว',
      second: 'cat',
    },
    {
      title: 'ตัวย่อ',
      tip: 'ทวนได้ทั้งจากตัวย่อ และจากชื่อเต็ม',
      first: 'DNA',
      second: 'กรดดีออกซีไรโบนิวคลีอิก',
    },
  ],
  cloze: [
    {
      title: 'ซ่อน 1 คำ',
      tip: 'คำใน {{c1::…}} จะกลายเป็นช่องว่าง [...]',
      first: 'เมืองหลวงของญี่ปุ่นคือ {{c1::โตเกียว}}',
    },
    {
      title: 'มีคำใบ้',
      tip: 'ใส่คำใบ้ต่อท้ายด้วย :: แล้วคำใบ้จะแสดงในช่องว่าง',
      first: 'น้ำเดือดที่ {{c1::100::ตัวเลข}} องศาเซลเซียส',
      second: 'ที่ความดัน 1 บรรยากาศ',
    },
    {
      title: 'หลายการ์ด',
      tip: 'ใช้เลขต่างกัน (c1, c2) ได้การ์ดละช่อง',
      first: '{{c1::ไมโทคอนเดรีย}} เป็นแหล่งผลิต {{c2::ATP}} ของเซลล์',
    },
    {
      title: 'ซ่อนหลายคำพร้อมกัน',
      tip: 'ใช้เลขเดียวกัน ทุกคำจะถูกซ่อนในการ์ดใบเดียว',
      first: 'ธงชาติไทยมีสี {{c1::แดง}} {{c1::ขาว}} และ {{c1::น้ำเงิน}}',
    },
    {
      title: 'ในสมการ',
      tip: 'ซ่อนบางส่วนของสูตรได้ด้วย',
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
  { tex: '\\[\\sum_{i=1}^{n} i\\]', label: 'บรรทัดเดี่ยว' },
] as const

/** What each note type makes, shown under the type picker. */
const TYPE_INTROS: Record<Note['type'], string> = {
  basic: 'เห็นด้านหน้า แล้วนึกคำตอบที่อยู่ด้านหลัง ได้ 1 การ์ด',
  'basic-reversed': 'ได้ 2 การ์ด: หน้าไปหลัง และหลังไปหน้า เหมาะกับคำศัพท์',
  cloze: 'ซ่อนคำในประโยคให้ทายทีละคำ เลือกคำแล้วกด "ซ่อนคำ" ได้เลย',
}

type Panel = 'examples' | 'math'

const toggleClass =
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

const codeClass =
  'block rounded-lg bg-muted px-2.5 py-1.5 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap text-foreground'

/**
 * Help under the note-type picker: two toggles, "see an example" and "how to write maths".
 * One panel is open at a time, and each shows little at once, so it stays easy to read.
 */
export function NoteExamples({
  type,
  labels,
  canUse,
  onUse,
}: {
  type: Note['type']
  /** The editor's names for its two fields, e.g. ด้านหน้า and ด้านหลัง. */
  labels: { first: string; second: string }
  /** False when a field already has text; using an example never overwrites. */
  canUse: boolean
  onUse: (first: string, second: string) => void
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const examplesId = useId()
  const mathId = useId()

  function toggle(next: Panel) {
    setPanel((current) => (current === next ? null : next))
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-muted-foreground">{TYPE_INTROS[type]}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={panel === 'examples'}
          aria-controls={examplesId}
          onClick={() => toggle('examples')}
          className={cn(
            toggleClass,
            panel === 'examples'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
          )}
        >
          <Lightbulb className="size-3.5" aria-hidden="true" />
          ดูตัวอย่าง
        </button>
        <button
          type="button"
          aria-expanded={panel === 'math'}
          aria-controls={mathId}
          onClick={() => toggle('math')}
          className={cn(
            toggleClass,
            panel === 'math'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
          )}
        >
          <Sigma className="size-3.5" aria-hidden="true" />
          วิธีเขียนสมการ
        </button>
      </div>

      {/* Contents render only once opened: they draw maths, which would load KaTeX on
          every deck page. */}
      {panel === 'examples' && (
        <ExamplesPanel
          key={type}
          id={examplesId}
          type={type}
          labels={labels}
          canUse={canUse}
          onUse={onUse}
        />
      )}
      {panel === 'math' && <MathPanel id={mathId} />}
    </div>
  )
}

function ExamplesPanel({
  id,
  type,
  labels,
  canUse,
  onUse,
}: {
  id: string
  type: Note['type']
  labels: { first: string; second: string }
  canUse: boolean
  onUse: (first: string, second: string) => void
}) {
  const examples = EXAMPLES[type]
  const [index, setIndex] = useState(0)
  const example = examples[index] ?? examples[0]!
  const tipId = useId()

  return (
    <section
      id={id}
      aria-label="ตัวอย่างโน้ต"
      className="mt-3 rounded-2xl border border-border bg-muted/20 p-4"
    >
      {examples.length > 1 && (
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">เลือกตัวอย่าง</legend>
          {examples.map((item, i) => (
            <button
              key={item.title}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                i === index
                  ? 'bg-foreground text-background'
                  : 'bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              {item.title}
            </button>
          ))}
        </fieldset>
      )}

      <p
        id={tipId}
        className={cn('text-sm text-foreground', examples.length > 1 && 'mt-3')}
      >
        {example.tip}
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-muted-foreground">พิมพ์แบบนี้</h4>
          <dl className="mt-1.5 grid gap-2">
            <div>
              <dt className="text-xs text-muted-foreground">{labels.first}</dt>
              <dd className="mt-0.5">
                <code className={codeClass}>{example.first}</code>
              </dd>
            </div>
            {example.second && (
              <div>
                <dt className="text-xs text-muted-foreground">{labels.second}</dt>
                <dd className="mt-0.5">
                  <code className={codeClass}>{example.second}</code>
                </dd>
              </div>
            )}
          </dl>
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-muted-foreground">ได้การ์ดแบบนี้</h4>
          <ExampleCards type={type} example={example} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          className={cn(secondaryButton, 'px-4 py-2 text-xs')}
          disabled={!canUse}
          aria-describedby={tipId}
          onClick={() =>
            onUse(textToHtml(example.first), textToHtml(example.second ?? ''))
          }
        >
          ใช้ตัวอย่างนี้
        </button>
        {!canUse && (
          <p className="text-xs text-muted-foreground">
            ใช้ได้เมื่อช่องยังว่าง จะได้ไม่ทับข้อความที่พิมพ์ไว้
          </p>
        )}
      </div>
    </section>
  )
}

/** What one example looks like as cards: question above the line, answer below. */
function ExampleCards({ type, example }: { type: Note['type']; example: NoteExample }) {
  const first = textToHtml(example.first)
  const second = textToHtml(example.second ?? '')
  const cards =
    type === 'cloze'
      ? clozeNumbers(first).map((n) => ({
          prompt: renderCloze(first, n, 'front'),
          answer: renderCloze(first, n, 'back'),
          extra: isBlankHtml(second) ? null : second,
        }))
      : (type === 'basic-reversed'
          ? [
              [first, second],
              [second, first],
            ]
          : [[first, second]]
        ).map(([prompt, answer]) => ({
          prompt: prompt ?? '',
          answer: answer ?? '',
          extra: null,
        }))

  return (
    <ol aria-label="การ์ดที่จะได้" className="mt-1.5 grid gap-2">
      {cards.map((card, i) => (
        <li key={i} className="rounded-xl border border-border bg-card px-3 py-2.5">
          {cards.length > 1 && (
            <p className="text-[11px] font-semibold text-muted-foreground">
              การ์ด {i + 1}
            </p>
          )}
          <RichContent html={card.prompt} className="text-sm text-foreground" />
          <hr className="my-2 border-dashed border-border" />
          <RichContent html={card.answer} className="text-sm text-muted-foreground" />
          {card.extra && (
            <RichContent
              html={card.extra}
              className="mt-1 text-xs text-muted-foreground"
            />
          )}
        </li>
      ))}
    </ol>
  )
}

function MathPanel({ id }: { id: string }) {
  return (
    <section
      id={id}
      aria-label="วิธีเขียนสมการ"
      className="mt-3 rounded-2xl border border-border bg-muted/20 p-4"
    >
      <p className="text-sm text-foreground">
        ใช้ได้ในทุกช่อง ครอบสมการด้วย <code className="font-mono">\( \)</code> หรือกดปุ่ม Σ
        บนแถบเครื่องมือ
      </p>
      <table className="mt-3 w-full text-sm">
        <thead className="sr-only">
          <tr>
            <th scope="col">ชนิด</th>
            <th scope="col">พิมพ์</th>
            <th scope="col">แสดงเป็น</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {MATH_SNIPPETS.map((snippet) => (
            <tr key={snippet.label}>
              <th
                scope="row"
                className="py-2 pr-3 text-left text-xs font-normal whitespace-nowrap text-muted-foreground"
              >
                {snippet.label}
              </th>
              <td className="py-2 pr-3">
                <code className="font-mono text-[13px] break-all text-foreground">
                  {snippet.tex}
                </code>
              </td>
              <td className="py-1 text-right">
                <RichContent html={`<p>${snippet.tex}</p>`} className="inline-block" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
