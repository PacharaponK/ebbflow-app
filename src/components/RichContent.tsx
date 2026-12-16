import { type ComponentPropsWithRef, useEffect, useMemo, useState } from 'react'
import { sanitizeHtml } from '@/lib/html'
import { hasMath, loadKatex, renderMath } from '@/lib/math'
import { getMediaUrl, mediaNamesIn, resolveMediaSrc } from '@/lib/media'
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

/** Blob URLs for the stored images named in `names` (null for a missing one). */
function useMediaUrls(names: readonly string[]): ReadonlyMap<string, string | null> {
  const key = names.join('\n')
  const [loaded, setLoaded] = useState<{ key: string; urls: Map<string, string | null> }>(
    { key: '', urls: new Map() },
  )
  useEffect(() => {
    if (!key) return
    let cancelled = false
    const wanted = key.split('\n')
    void Promise.all(
      wanted.map(
        async (name) => [name, await getMediaUrl(name).catch(() => null)] as const,
      ),
    ).then((entries) => {
      if (!cancelled) setLoaded({ key, urls: new Map(entries) })
    })
    return () => {
      cancelled = true
    }
  }, [key])
  return loaded.key === key ? loaded.urls : EMPTY_URLS
}

const EMPTY_URLS: ReadonlyMap<string, string | null> = new Map()

/**
 * Renders a note field's HTML, sanitised, with `\( … \)` and `\[ … \]` maths drawn by
 * KaTeX (`src/lib/math.ts`) and `<img src="name">` shown from the media table
 * (`src/lib/media.ts`). The only place field HTML enters the DOM.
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
  const mediaNames = useMemo(() => mediaNamesIn(clean), [clean])
  const mediaUrls = useMediaUrls(mediaNames)
  const rendered = useMemo(() => {
    const withMath = needsMath && katex ? renderMath(katex, clean) : clean
    return mediaNames.length > 0 ? resolveMediaSrc(withMath, mediaUrls) : withMath
  }, [needsMath, katex, clean, mediaNames, mediaUrls])
  return (
    <div
      {...props}
      className={cn('rich-content', className)}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  )
}
