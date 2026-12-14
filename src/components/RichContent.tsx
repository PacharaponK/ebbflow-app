import { type ComponentPropsWithRef, useMemo } from 'react'
import { sanitizeHtml } from '@/lib/html'
import { cn } from '@/lib/utils'

/** Renders a note field's HTML, sanitised. The only place field HTML enters the DOM. */
export function RichContent({
  html,
  className,
  ...props
}: { html: string } & Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'dangerouslySetInnerHTML'
>) {
  const clean = useMemo(() => sanitizeHtml(html), [html])
  return (
    <div
      {...props}
      className={cn('rich-content', className)}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  )
}
