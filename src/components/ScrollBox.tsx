import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A box that scrolls when its table is too big; it takes focus so the keyboard can scroll it. */
export function ScrollBox({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'overflow-auto rounded-2xl border border-border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        className,
      )}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling area must be reachable by keyboard
      tabIndex={0}
    >
      {children}
    </div>
  )
}
