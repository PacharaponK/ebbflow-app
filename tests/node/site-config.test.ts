import { publicRoutes, resolveSiteUrl } from '../../site.config.ts'

describe('resolveSiteUrl', () => {
  it('prefers SITE_URL and strips trailing slashes', () => {
    expect(
      resolveSiteUrl({
        SITE_URL: 'https://ebbflow.app/',
        VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app',
      }),
    ).toBe('https://ebbflow.app')
  })

  it('falls back to the Vercel production domain', () => {
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'ebbflow.vercel.app' })).toBe(
      'https://ebbflow.vercel.app',
    )
  })

  it('falls back to localhost', () => {
    expect(resolveSiteUrl({})).toBe('http://localhost:4173')
  })
})

describe('publicRoutes', () => {
  it('are unique, root-relative, dated, and paired with alternates', () => {
    const paths = publicRoutes.map((r) => r.path)
    expect(new Set(paths).size).toBe(paths.length)
    for (const r of publicRoutes) {
      expect(r.path).toMatch(/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/)
      expect(r.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(['th', 'en']).toContain(r.locale)
      expect(paths).toContain(r.alternates.th)
      expect(paths).toContain(r.alternates.en)
    }
  })
})
