import { useId } from 'react'
import { RichContent } from '@/components/RichContent'
import { labelClass } from '@/features/app-shell/styles'
import { useT } from '@/lib/i18n'

/** How a basic note's maths will look on the card; shown only when a field has maths. */
export function MathPreview({
  sides,
}: {
  sides: readonly { label: string; html: string }[]
}) {
  const { t } = useT()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="mt-5">
      <h3 id={headingId} className={labelClass}>
        {t('ตัวอย่างสมการ', 'Math preview')}
      </h3>
      <dl className="mt-2 grid gap-2 md:grid-cols-2">
        {sides.map((side) => (
          <div
            key={side.label}
            className="min-w-0 rounded-2xl border border-border bg-muted/30 px-4 py-3"
          >
            <dt className="text-xs font-semibold text-muted-foreground">{side.label}</dt>
            <dd>
              <RichContent className="mt-1 text-base text-foreground" html={side.html} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
