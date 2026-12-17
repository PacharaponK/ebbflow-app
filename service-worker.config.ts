import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { publicRoutes } from './site.config.ts'

/**
 * What the service worker (scripts/sw.js) saves when it installs: every page, script and
 * style the app needs, the engine that reads Anki files, and the fonts for Thai, Latin, symbols
 * and maths. Font subsets for other scripts are left to the browser's normal cache.
 */
export function shouldPrecache(asset: string): boolean {
  if (/\.(js|css|wasm)$/.test(asset)) return true
  if (!asset.endsWith('.woff2')) return false
  return asset.startsWith('KaTeX_') || /-(latin|latin-ext|thai|symbols)-/.test(asset)
}

const STATIC_FILES = [
  '/__spa-fallback.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
]

/** The file on disk that a URL is served from. */
function fileFor(clientDir: string, url: string): string {
  if (url === '/') return path.join(clientDir, 'index.html')
  // Prerendered pages are folders: /how-fsrs-works → how-fsrs-works/index.html.
  return path.join(clientDir, path.extname(url) ? url : `${url}/index.html`)
}

/** Writes build/client/sw.js; returns how many files it saves and their total size. */
export async function writeServiceWorker(clientDir: string, source: string) {
  const assets = (await readdir(path.join(clientDir, 'assets')))
    .filter(shouldPrecache)
    .map((name) => `/assets/${name}`)
  const urls = [...publicRoutes.map((route) => route.path), ...STATIC_FILES, ...assets]

  // The version changes whenever any saved file does, and with it sw.js itself.
  const hash = createHash('sha256')
  let bytes = 0
  for (const url of urls) {
    const content = await readFile(fileFor(clientDir, url))
    bytes += content.length
    hash.update(url).update('\0').update(content)
  }
  const version = hash.digest('hex').slice(0, 16)

  const template = await readFile(source, 'utf8')
  if (!template.includes("'__VERSION__'") || !template.includes('/* PRECACHE */ []')) {
    throw new Error(`${source} lost its VERSION or PRECACHE placeholder`)
  }
  const worker = template
    .replace("'__VERSION__'", JSON.stringify(version))
    .replace('/* PRECACHE */ []', JSON.stringify(urls, null, 2))
  await writeFile(path.join(clientDir, 'sw.js'), worker)
  return { files: urls.length, bytes, version }
}
