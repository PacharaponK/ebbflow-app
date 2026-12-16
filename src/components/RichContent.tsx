import { type ComponentPropsWithRef, useEffect, useMemo, useState } from 'react'
import { sanitizeHtml } from '@/lib/html'
import { hasMath, loadKatex, renderMath } from '@/lib/math'
import { cn } from '@/lib/utils'

type KatexModule = Awaited<ReturnType<typeof loadKatex>>

/** Set once KaTeX has loaded, so later cards render maths on their first paint. */
let loadedKatex: KatexModule | null = null

/** KaTeX when `needed`, loading it on first use; null until it is ready. */
function useKatex(needed: boolean): KatexModule | null {
  const [katex, setKatex] = useState(loadedKatex)
  useEffect(() => {
    if (!needed || katex) return
    let cancelled = false
    loadKatex()
      .then((module) => {
        loadedKatex = module
        if (!cancelled) setKatex(module)
      })
      // Offline before the maths chunk was cached: the TeX source stays visible.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [needed, katex])
  return katex
}

/**
 * Renders a note field's HTML, sanitised, with `\( … \)` and `\[ … \]` maths drawn by
 * KaTeX (`src/lib/math.ts`). The only place field HTML enters the DOM.
 */
export function RichContent({
  html,
  className,
  ...props
}: { html: string } & Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'dangerouslySetInnerHTML'
>) {
  const clean = useMemo(() => sanitizeHtml(html), [html])
  const needsMath = useMemo(() => hasMath(clean), [clean])
  const katex = useKatex(needsMath)
  const rendered = useMemo(
    () => (needsMath && katex ? renderMath(katex, clean) : clean),
    [needsMath, katex, clean],
  )
  return (
    <div
      {...props}
      className={cn('rich-content', className)}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  )
}
