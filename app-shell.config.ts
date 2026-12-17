import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Every /app URL is served the same __spa-fallback.html, which React Router only fills with the
 * root's scripts. The app's own code (its layout, the deck list and the database library) was
 * then found one download at a time: the entry script, then those routes, then their imports.
 * On 4G that chain held the deck list back by about a second. Listing those files in the
 * fallback lets the browser fetch them all at once, alongside the entry script.
 */
export const APP_SHELL_ROUTES = ['routes/app-layout', 'routes/app-home'] as const

interface ManifestRoute {
  module: string
  imports?: string[]
}

export interface RouteManifest {
  routes: Record<string, ManifestRoute | undefined>
}

/** Reads `window.__reactRouterManifest={…}` back into an object. */
export function parseRouteManifest(script: string): RouteManifest {
  const start = script.indexOf('{')
  const end = script.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('App shell: unreadable route manifest')
  return JSON.parse(script.slice(start, end + 1)) as RouteManifest
}

/** The scripts the given routes need, each once, in the order the manifest lists them. */
export function routeScripts(
  manifest: RouteManifest,
  routeIds: readonly string[],
): string[] {
  const scripts = new Set<string>()
  for (const id of routeIds) {
    const route = manifest.routes[id]
    if (!route) throw new Error(`App shell: the route manifest has no ${id}`)
    scripts.add(route.module)
    for (const file of route.imports ?? []) scripts.add(file)
  }
  return [...scripts]
}

const PRELOAD = /<link rel="modulepreload" href="([^"]+)"\/>/g

/** The page with a modulepreload link for each script it does not preload yet. */
export function withModulePreloads(html: string, scripts: readonly string[]): string {
  const links = [...html.matchAll(PRELOAD)]
  const last = links.at(-1)
  if (!last) throw new Error('App shell: the page has no modulepreload links to follow')
  const listed = new Set(links.map(([, href]) => href))
  const added = scripts
    .filter((src) => !listed.has(src))
    .map((src) => `<link rel="modulepreload" href="${src}"/>`)
    .join('')
  const at = last.index + last[0].length
  return html.slice(0, at) + added + html.slice(at)
}

/** Adds the app shell's scripts to build/client/__spa-fallback.html; returns how many. */
export async function preloadAppShell(clientDir: string): Promise<number> {
  const assets = path.join(clientDir, 'assets')
  const manifestFile = (await readdir(assets)).find((f) => /^manifest-.*\.js$/.test(f))
  if (!manifestFile) throw new Error('App shell: no route manifest in assets/')
  const manifest = parseRouteManifest(
    await readFile(path.join(assets, manifestFile), 'utf8'),
  )

  const page = path.join(clientDir, '__spa-fallback.html')
  const before = await readFile(page, 'utf8')
  const after = withModulePreloads(before, routeScripts(manifest, APP_SHELL_ROUTES))
  await writeFile(page, after)
  return (
    after.split('rel="modulepreload"').length - before.split('rel="modulepreload"').length
  )
}
