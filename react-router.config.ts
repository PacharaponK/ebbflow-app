import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Config } from '@react-router/dev/config'
import {
  isLocalSiteUrl,
  NOT_FOUND_PRERENDER_PATH,
  publicRoutes,
  resolveSiteUrl,
} from './site.config.ts'
import { preloadAppShell } from './app-shell.config.ts'
import { addContentSecurityPolicy } from './csp.config.ts'
import { writeServiceWorker } from './service-worker.config.ts'

export default {
  appDirectory: 'src',
  // No runtime server: the build is plain static files (Vercel static hosting).
  ssr: false,
  // Public pages get real HTML at build time, which is what crawlers and link previews read.
  // Render the deck navigation immediately. Deeper app links use the SPA fallback.
  prerender: [...publicRoutes.map((r) => r.path), '/app', NOT_FOUND_PRERENDER_PATH],

  async buildEnd({ reactRouterConfig, viteConfig }) {
    const clientDir = path.join(reactRouterConfig.buildDirectory, 'client')
    const siteUrl = resolveSiteUrl()

    if (isLocalSiteUrl(siteUrl)) {
      viteConfig.logger.warn(
        'SEO: SITE_URL is not set, so canonical URLs and the sitemap point at localhost. ' +
          'Fine for local builds and CI; Vercel sets VERCEL_PROJECT_PRODUCTION_URL automatically.',
      )
    }

    // /404 is prerendered from the catch-all route, then moved to /404.html so static hosts
    // (Vercel included) serve it with a real 404 status for unknown URLs.
    const notFoundDir = path.join(clientDir, NOT_FOUND_PRERENDER_PATH.slice(1))
    await rename(path.join(notFoundDir, 'index.html'), path.join(clientDir, '404.html'))
    await rm(notFoundDir, { recursive: true, force: true })

    const toAbs = (routePath: string) =>
      routePath === '/' ? `${siteUrl}/` : `${siteUrl}${routePath}`
    const urls = publicRoutes
      .map((r) => {
        const loc = toAbs(r.path)
        const thHref = toAbs(r.alternates.th)
        const enHref = toAbs(r.alternates.en)
        return [
          '  <url>',
          `    <loc>${loc}</loc>`,
          `    <lastmod>${r.lastModified}</lastmod>`,
          `    <xhtml:link rel="alternate" hreflang="th" href="${thHref}"/>`,
          `    <xhtml:link rel="alternate" hreflang="en" href="${enHref}"/>`,
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${thHref}"/>`,
          '  </url>',
        ].join('\n')
      })
      .join('\n')
    await writeFile(
      path.join(clientDir, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
    )

    // Crawling stays open everywhere: the app pages opt out with noindex instead, because a
    // Disallow would stop crawlers from ever seeing that noindex.
    await writeFile(
      path.join(clientDir, 'robots.txt'),
      `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
    )

    await mkdir(clientDir, { recursive: true })
    viteConfig.logger.info(
      `SEO: wrote sitemap.xml, robots.txt and 404.html for ${siteUrl}`,
    )

    // Before the policy and the service worker, which both read the finished pages.
    const preloads = await preloadAppShell(clientDir)
    viteConfig.logger.info(
      `App shell: the /app fallback now preloads ${preloads} more scripts`,
    )

    const pages = await addContentSecurityPolicy(clientDir)
    viteConfig.logger.info(`CSP: added the content security policy to ${pages} pages`)

    // Offline use: after every other file is written, so the worker's list sees them all.
    const worker = await writeServiceWorker(clientDir, path.resolve('scripts/sw.js'))
    viteConfig.logger.info(
      `Offline: sw.js ${worker.version} saves ${worker.files} files (${Math.round(worker.bytes / 1024)} KB)`,
    )
  },
} satisfies Config
