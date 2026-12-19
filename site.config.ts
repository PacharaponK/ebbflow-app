/**
 * Single source of truth for site-wide SEO settings.
 * Read at build time by vite.config.ts (injected into the client as import.meta.env.SITE_URL)
 * and by react-router.config.ts (prerender list, sitemap.xml, robots.txt).
 */

export interface PublicRoute {
  /** URL path, no trailing slash (except "/"). */
  path: string
  /** ISO date of the last meaningful content change, for sitemap <lastmod>. */
  lastModified: string
  locale: 'th' | 'en'
  alternates: { th: string; en: string }
}

/** Pages that are prerendered to static HTML and listed in sitemap.xml. */
export const publicRoutes: PublicRoute[] = [
  {
    path: '/',
    lastModified: '2026-12-19',
    locale: 'th',
    alternates: { th: '/', en: '/en' },
  },
  {
    path: '/how-fsrs-works',
    lastModified: '2026-12-19',
    locale: 'th',
    alternates: { th: '/how-fsrs-works', en: '/en/how-fsrs-works' },
  },
  {
    path: '/en',
    lastModified: '2026-12-19',
    locale: 'en',
    alternates: { th: '/', en: '/en' },
  },
  {
    path: '/en/how-fsrs-works',
    lastModified: '2026-12-19',
    locale: 'en',
    alternates: { th: '/how-fsrs-works', en: '/en/how-fsrs-works' },
  },
]

/** Paths prerendered but kept out of the sitemap (moved/renamed after build). */
export const NOT_FOUND_PRERENDER_PATH = '/404'

const LOCAL_URL = 'http://localhost:4173'

/**
 * The canonical origin, with no trailing slash. In order of precedence:
 * 1. SITE_URL, set it once you have a custom domain (e.g. https://ebbflow.app)
 * 2. VERCEL_PROJECT_PRODUCTION_URL, set automatically by Vercel on every build
 * 3. localhost, for local builds and CI
 */
export function resolveSiteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const explicit = env.SITE_URL?.trim()
  if (explicit) return explicit.replace(/\/+$/, '')
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (vercel) return `https://${vercel.replace(/\/+$/, '')}`
  return LOCAL_URL
}

export function isLocalSiteUrl(url: string): boolean {
  return url === LOCAL_URL
}
