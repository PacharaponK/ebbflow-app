import { Lightbulb, Sigma } from 'lucide-react'
import { useId, useState } from 'react'
import { RichContent } from '@/components/RichContent'
import type { Note } from '@/db/types'
import { secondaryButton } from '@/features/app-shell/styles'
import { clozeNumbers, renderCloze } from '@/lib/cloze'
import { isBlankHtml, textToHtml } from '@/lib/html'
import { type Locale, useT } from '@/lib/i18n'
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

const EXAMPLES_BY_LOCALE: Record<Locale, Record<Note['type'], NoteExample[]>> = {
  th: {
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
  },
  en: {
    basic: [
      {
        title: 'Vocabulary',
        tip: 'Put the word on the front and its meaning on the back',
        first: 'ephemeral',
        second: 'lasting for a very short time',
      },
      {
        title: 'With math',
        tip: 'Wrap formulas in \\( \\) to render them with KaTeX',
        first: 'What is the derivative of \\(x^2\\)?',
        second: '\\(2x\\)',
      },
    ],
    'basic-reversed': [
      {
        title: 'Vocabulary',
        tip: 'Creates both Front → Back and Back → Front cards',
        first: '猫 (ねこ)',
        second: 'cat',
      },
      {
        title: 'Acronym',
        tip: 'Practise recalling from both the acronym and the full name',
        first: 'DNA',
        second: 'Deoxyribonucleic acid',
      },
    ],
    cloze: [
      {
        title: 'Single blank',
        tip: 'Text inside {{c1::…}} becomes a [...] blank',
        first: 'The capital of Japan is {{c1::Tokyo}}.',
      },
      {
        title: 'With hint',
        tip: 'Append ::hint to show a prompt inside the blank',
        first: 'Water boils at {{c1::100::number}} degrees Celsius.',
        second: 'At 1 atm pressure',
      },
      {
        title: 'Multiple cards',
        tip: 'Use different numbers (c1, c2) to create one card per blank',
        first: '{{c1::Mitochondria}} generate {{c2::ATP}} for the cell.',
      },
      {
        title: 'Grouped blanks',
        tip: 'Reuse the same number to hide multiple words on one card',
        first: 'Primary light colours are {{c1::red}}, {{c1::green}}, and {{c1::blue}}.',
      },
      {
        title: 'Inside math',
        tip: 'You can blank part of a LaTeX equation too',
        first: 'The area of a circle is \\(A = {{c1::\\pi r^2}}\\).',
      },
    ],
  },
}

const MATH_SNIPPETS_BY_LOCALE: Record<Locale, readonly { tex: string; label: string }[]> =
  {
    th: [
      { tex: '\\(x^2\\)', label: 'ยกกำลัง' },
      { tex: '\\(x_1\\)', label: 'ตัวห้อย' },
      { tex: '\\(\\frac{a}{b}\\)', label: 'เศษส่วน' },
      { tex: '\\(\\sqrt{x}\\)', label: 'รากที่สอง' },
      { tex: '\\(\\pi, \\alpha, \\beta\\)', label: 'อักษรกรีก' },
      { tex: '\\(\\le \\ge \\ne\\)', label: 'เปรียบเทียบ' },
      { tex: '\\[\\sum_{i=1}^{n} i\\]', label: 'บรรทัดเดี่ยว' },
    ],
    en: [
      { tex: '\\(x^2\\)', label: 'Power' },
      { tex: '\\(x_1\\)', label: 'Subscript' },
      { tex: '\\(\\frac{a}{b}\\)', label: 'Fraction' },
      { tex: '\\(\\sqrt{x}\\)', label: 'Square root' },
      { tex: '\\(\\pi, \\alpha, \\beta\\)', label: 'Greek letters' },
      { tex: '\\(\\le \\ge \\ne\\)', label: 'Comparison' },
      { tex: '\\[\\sum_{i=1}^{n} i\\]', label: 'Display block' },
    ],
  }

const TYPE_INTROS_BY_LOCALE: Record<Locale, Record<Note['type'], string>> = {
  th: {
    basic: 'เห็นด้านหน้า แล้วนึกคำตอบที่อยู่ด้านหลัง ได้ 1 การ์ด',
    'basic-reversed': 'ได้ 2 การ์ด: หน้าไปหลัง และหลังไปหน้า เหมาะกับคำศัพท์',
    cloze: 'ซ่อนคำในประโยคให้ทายทีละคำ เลือกคำแล้วกด "ซ่อนคำ" ได้เลย',
  },
  en: {
    basic: 'See the front, recall the back. Creates 1 card.',
    'basic-reversed':
      'Creates 2 cards: front to back and back to front. Great for vocabulary.',
    cloze:
      'Hide words in a sentence as fill-in-the-blank cards. Select text and click "Cloze".',
  },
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
  /** The editor's names for its two fields, e.g. Front and Back. */
  labels: { first: string; second: string }
  /** False when a field already has text; using an example never overwrites. */
  canUse: boolean
  onUse: (first: string, second: string) => void
}) {
  const { locale, t } = useT()
  const [panel, setPanel] = useState<Panel | null>(null)
  const examplesId = useId()
  const mathId = useId()

  function toggle(next: Panel) {
    setPanel((current) => (current === next ? null : next))
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-muted-foreground">
        {TYPE_INTROS_BY_LOCALE[locale][type]}
      </p>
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
          {t('ดูตัวอย่าง', 'See examples')}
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
          {t('วิธีเขียนสมการ', 'How to write math')}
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
  const { locale, t } = useT()
  const examples = EXAMPLES_BY_LOCALE[locale][type]
  const [index, setIndex] = useState(0)
  const example = examples[index] ?? examples[0]!
  const tipId = useId()

  return (
    <section
      id={id}
      aria-label={t('ตัวอย่างโน้ต', 'Note examples')}
      className="mt-3 rounded-2xl border border-border bg-muted/20 p-4"
    >
      {examples.length > 1 && (
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">{t('เลือกตัวอย่าง', 'Choose example')}</legend>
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
          <h4 className="text-xs font-semibold text-muted-foreground">
            {t('พิมพ์แบบนี้', 'Type this')}
          </h4>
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
          <h4 className="text-xs font-semibold text-muted-foreground">
            {t('ได้การ์ดแบบนี้', 'Creates these cards')}
          </h4>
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
          {t('ใช้ตัวอย่างนี้', 'Use this example')}
        </button>
        {!canUse && (
          <p className="text-xs text-muted-foreground">
            {t(
              'ใช้ได้เมื่อช่องยังว่าง จะได้ไม่ทับข้อความที่พิมพ์ไว้',
              'Only available when fields are empty so your text is never overwritten.',
            )}
          </p>
        )}
      </div>
    </section>
  )
}

/** What one example looks like as cards: question above the line, answer below. */
function ExampleCards({ type, example }: { type: Note['type']; example: NoteExample }) {
  const { t } = useT()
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
    <ol aria-label={t('การ์ดที่จะได้', 'Generated cards')} className="mt-1.5 grid gap-2">
      {cards.map((card, i) => (
        <li key={i} className="rounded-xl border border-border bg-card px-3 py-2.5">
          {cards.length > 1 && (
            <p className="text-[11px] font-semibold text-muted-foreground">
              {t(`การ์ด ${i + 1}`, `Card ${i + 1}`)}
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
  const { locale, t } = useT()
  const snippets = MATH_SNIPPETS_BY_LOCALE[locale]
  return (
    <section
      id={id}
      aria-label={t('วิธีเขียนสมการ', 'How to write math')}
      className="mt-3 rounded-2xl border border-border bg-muted/20 p-4"
    >
      <p className="text-sm text-foreground">
        {t('ใช้ได้ในทุกช่อง ครอบสมการด้วย ', 'Works in any field. Wrap math in ')}
        <code className="font-mono">\( \)</code>
        {t(' หรือกดปุ่ม Σ บนแถบเครื่องมือ', ' or click the Σ button on the toolbar.')}
      </p>
      <table className="mt-3 w-full text-sm">
        <thead className="sr-only">
          <tr>
            <th scope="col">{t('ชนิด', 'Kind')}</th>
            <th scope="col">{t('พิมพ์', 'Input')}</th>
            <th scope="col">{t('แสดงเป็น', 'Output')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {snippets.map((snippet) => (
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
