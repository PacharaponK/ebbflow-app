import newsreaderItalicUrl from '@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2?url'
import { LandingPage } from '@/features/marketing/LandingPage'
import type { Route } from './+types/home'

// The hero headline is partly italic: preload that face here (not site-wide) to avoid a
// late font swap shifting the layout.
export const links: Route.LinksFunction = () => [
  {
    rel: 'preload',
    href: newsreaderItalicUrl,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
]

export default LandingPage
