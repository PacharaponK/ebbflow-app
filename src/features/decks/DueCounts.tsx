import type { QueueCounts } from '@/scheduler/queue'
import { cn } from '@/lib/utils'

const ITEMS = [
  { key: 'new', label: 'ใหม่', className: 'bg-state-new/12 text-state-new-ink' },
  {
    key: 'learning',
    label: 'กำลังเรียน',
    className: 'bg-state-learn/15 text-state-learn-ink',
  },
  {
    key: 'review',
    label: 'ทบทวน',
    className: 'bg-state-review/15 text-state-review-ink',
  },
] as const

/** Today's new / learning / review counts as coloured pills. */
export function DueCounts({
  counts,
  className,
}: {
  counts: QueueCounts
  className?: string
}) {
  return (
    <ul className={cn('flex flex-wrap gap-2', className)} aria-label="การ์ดที่ต้องทบทวนวันนี้">
      {ITEMS.map((item) => (
        <li
          key={item.key}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
            item.className,
          )}
        >
          <span>{item.label}</span>
          <span className="font-mono tabular-nums">{counts[item.key]}</span>
        </li>
      ))}
    </ul>
  )
}
