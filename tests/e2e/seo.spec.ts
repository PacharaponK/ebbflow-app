import { expect, test } from '@playwright/test'

// What crawlers and link-preview bots see: the raw HTML, with no JavaScript executed.

const ORIGIN = 'http://localhost:4173'

function metaContent(
  html: string,
  attr: 'name' | 'property',
  key: string,
): string | undefined {
  const re = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`)
  return re.exec(html)?.[1]
}

function jsonLdTypes(html: string): string[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(
    (m) => JSON.parse(m[1] ?? '{}')['@type'],
  )
}

const pages = [
  {
    path: '/',
    canonical: `${ORIGIN}/`,
    h1: 'แฟลชการ์ดจัดตารางความจำด้วย FSRS',
    schemas: ['Organization', 'WebSite', 'WebApplication', 'FAQPage'],
    ogImage: `${ORIGIN}/og/default.png`,
  },
  {
    path: '/how-fsrs-works',
    canonical: `${ORIGIN}/how-fsrs-works`,
    h1: 'การทำงานของ FSRS',
    schemas: ['TechArticle', 'BreadcrumbList'],
    ogImage: `${ORIGIN}/og/how-fsrs-works.png`,
  },
]

for (const page of pages) {
  test(`${page.path} is prerendered with complete metadata`, async ({ request }) => {
    const res = await request.get(page.path)
    expect(res.status()).toBe(200)
    const html = await res.text()

    expect(html).toMatch(/<html lang="th">/)
    expect(html).toMatch(/<title>[^<]{10,70}<\/title>/)
    expect(metaContent(html, 'name', 'description')?.length).toBeGreaterThan(70)
    expect(metaContent(html, 'name', 'robots')).toMatch(/^index, follow/)
    expect(html).toContain(`<link rel="canonical" href="${page.canonical}"/>`)
    expect(metaContent(html, 'property', 'og:url')).toBe(page.canonical)
    expect(metaContent(html, 'property', 'og:image')).toBe(page.ogImage)
    expect(metaContent(html, 'name', 'twitter:card')).toBe('summary_large_image')
    expect(jsonLdTypes(html)).toEqual(page.schemas)

    // Real content is in the HTML, not only after hydration.
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(html).toContain(page.h1)

    // Metadata lands in <head>, not <body>.
    const headEnd = html.indexOf('</head>')
    expect(html.indexOf('<link rel="canonical"')).toBeLessThan(headEnd)
    expect(html.indexOf('<meta name="description"')).toBeLessThan(headEnd)

    // Referenced images exist.
    expect((await request.get(page.ogImage)).status()).toBe(200)
  })
}

test('the app is crawlable but not indexable', async ({ request }) => {
  const res = await request.get('/app')
  expect(res.status()).toBe(200)
  expect(res.headers()['x-robots-tag']).toBe('noindex')
  expect(await res.text()).toContain('<meta name="robots" content="noindex"/>')
})

test('unknown URLs return a real 404 page', async ({ request }) => {
  const res = await request.get('/definitely/not/a/page')
  expect(res.status()).toBe(404)
  const html = await res.text()
  expect(html).toContain('ไม่พบหน้านี้')
  expect(html).toContain('<meta name="robots" content="noindex"/>')
})

test('trailing slashes redirect to the canonical URL', async ({ request }) => {
  const res = await request.get('/how-fsrs-works/', { maxRedirects: 0 })
  expect(res.status()).toBe(308)
  expect(res.headers()['location']).toBe('/how-fsrs-works')
})

test('sitemap lists exactly the public pages', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text()
  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
  expect(locs).toEqual([`${ORIGIN}/`, `${ORIGIN}/how-fsrs-works`])
  expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/)
})

test('robots.txt allows crawling and points to the sitemap', async ({ request }) => {
  const txt = await (await request.get('/robots.txt')).text()
  expect(txt).toContain('Allow: /')
  expect(txt).not.toContain('Disallow')
  expect(txt).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`)
})

test('icons and manifest are served', async ({ request }) => {
  for (const path of [
    '/favicon.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/apple-touch-icon.png',
    '/manifest.webmanifest',
  ]) {
    expect((await request.get(path)).status(), path).toBe(200)
  }
})
