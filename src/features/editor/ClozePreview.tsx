import { useId, useMemo, useState } from 'react'
import { RichContent } from '@/components/RichContent'
import { labelClass } from '@/features/app-shell/styles'
import { clozeNumbers, renderCloze } from '@/lib/cloze'
import { useT } from '@/lib/i18n'
import { modKeyLabel } from '@/lib/platform'
import { cn } from '@/lib/utils'

/** Live preview of the cards a cloze note will make: one per cloze number. */
export function ClozePreview({ text }: { text: string }) {
  const { t } = useT()
  const headingId = useId()
  const [showAnswers, setShowAnswers] = useState(false)
  const numbers = useMemo(() => clozeNumbers(text), [text])
  const modKey = modKeyLabel()

  return (
    <section aria-labelledby={headingId} className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className={labelClass}>
          {t('ตัวอย่างการ์ด', 'Card preview')}
          {numbers.length > 0 &&
            t(
              ` (${numbers.length} การ์ด)`,
              ` (${numbers.length} ${numbers.length === 1 ? 'card' : 'cards'})`,
            )}
        </h3>
        {numbers.length > 0 && (
          <button
            type="button"
            aria-pressed={showAnswers}
            onClick={() => setShowAnswers((value) => !value)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
              showAnswers
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:bg-secondary',
            )}
          >
            {t('แสดงคำตอบ', 'Show answers')}
          </button>
        )}
      </div>

      {numbers.length === 0 ? (
        <p className="mt-2 rounded-2xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
          {t(
            'เลือกคำในข้อความแล้วกด "ซ่อนคำ"',
            'Select a word in the text and click "Cloze"',
          )}
          <span className="pointer-coarse:hidden">
            {' '}
            (<kbd className="font-mono">{modKey}+Shift+C</kbd>)
          </span>
          {t(
            ' คำนั้นจะกลายเป็นช่องว่างให้เติม แต่ละช่องจะได้ 1 การ์ด',
            ' to turn it into a blank. Each cloze number creates one card.',
          )}
        </p>
      ) : (
        <ol aria-label={t('ตัวอย่างการ์ด', 'Card preview')} className="mt-2 grid gap-2">
          {numbers.map((n) => (
            <li
              key={n}
              className="rounded-2xl border border-border bg-muted/30 px-4 py-3"
            >
              <p className="text-xs font-semibold text-muted-foreground">
                {t(`ช่องที่ ${n}`, `Cloze ${n}`)}
              </p>
              <RichContent
                className="mt-1 text-base text-foreground"
                html={renderCloze(text, n, showAnswers ? 'back' : 'front')}
              />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
