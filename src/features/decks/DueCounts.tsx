import { intlLocale, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { QueueCounts } from '@/scheduler/queue'

export function NextStudy({ at }: { at: number | null }) {
  const { locale, t } = useT()
  if (at === null) return null
  const date = new Date(at)
  return (
    <p className="mt-2 text-sm font-medium text-foreground">
      {t('ทบทวนครั้งถัดไป ', 'Next review ')}
      <time dateTime={date.toISOString()}>
        {date.toLocaleString(intlLocale(locale), {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}
      </time>
    </p>
  )
}

/** Today's new / learning / review counts as coloured pills. */
export function DueCounts({
  counts,
  className,
}: {
  counts: QueueCounts
  className?: string
}) {
  const { t } = useT()
  const items = [
    {
      key: 'new',
      label: t('ใหม่', 'New'),
      className: 'bg-state-new/12 text-state-new-ink',
    },
    {
      key: 'learning',
      label: t('กำลังเรียน', 'Learning'),
      className: 'bg-state-learn/15 text-state-learn-ink',
    },
    {
      key: 'review',
      label: t('ทบทวน', 'Review'),
      className: 'bg-state-review/15 text-state-review-ink',
    },
  ] as const

  return (
    <ul
      className={cn('flex flex-wrap gap-1.5 sm:gap-2', className)}
      aria-label={t('การ์ดที่ต้องทบทวนวันนี้', 'Cards due today')}
    >
      {items.map((item) => (
        <li
          key={item.key}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap sm:gap-1.5 sm:px-3',
            item.className,
          )}
        >
          <span>{item.label}</span>
          <span className="tabular-nums">{counts[item.key]}</span>
        </li>
      ))}
    </ul>
  )
}
