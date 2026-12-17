/* Ebbflow service worker: keeps the app usable with no connection.
 *
 * The build (react-router.config.ts → service-worker.config.ts) copies this file to
 * build/client/sw.js with VERSION and PRECACHE filled in, so every deploy that changes a
 * file also changes this one, which is how the browser learns there is a new version.
 *
 * - Pages: the network first. With no connection (or none within a few seconds when a
 *   saved copy exists) /app/* gets the saved app page, the public pages their saved copy,
 *   and anything else the offline page.
 * - /assets/*: from the cache first. Their names change whenever their content does.
 * - Everything else of ours (icons, manifest): the network first, then the cache.
 * The cache of the version before is kept, so a tab opened before an update can still
 * load the parts of the app it has not loaded yet.
 */

const VERSION = '__VERSION__'
/** @type {string[]} */
const PRECACHE = /* PRECACHE */ []
const PREFIX = 'ebbflow-'
const CACHE = `${PREFIX}${VERSION}`
const APP_SHELL = '/__spa-fallback.html'
const OFFLINE_PAGE = '/offline.html'
const PAGE_TIMEOUT_MS = 4000

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const stored = await caches.open(`${PREFIX}versions`)
      const previous = await stored.match('/current').then((r) => r?.text())
      const keep = new Set([CACHE, `${PREFIX}versions`])
      if (previous && previous !== CACHE) keep.add(previous)
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && !keep.has(key)) await caches.delete(key)
      }
      await stored.put('/current', new Response(CACHE))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') event.respondWith(page(request, url))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(asset(request))
  else event.respondWith(other(request))
})

const isApp = (pathname) => pathname === '/app' || pathname.startsWith('/app/')

async function page(request, url) {
  const savedUrl = isApp(url.pathname)
    ? APP_SHELL
    : PRECACHE.includes(url.pathname)
      ? url.pathname
      : null
  const saved = savedUrl ? await caches.match(savedUrl) : undefined
  const network = fetch(request)
  // If the saved copy answers first, a later network failure is expected, not an error.
  network.catch(() => {})

  try {
    if (!saved) return await network
    // A saved copy exists: do not keep a slow connection waiting for long.
    const timeout = new Promise((resolve) => setTimeout(resolve, PAGE_TIMEOUT_MS, null))
    return (await Promise.race([network, timeout])) ?? saved
  } catch {
    return saved ?? (await caches.match(OFFLINE_PAGE)) ?? Response.error()
  }
}

async function asset(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  }
  return response
}

async function other(request) {
  try {
    return await fetch(request)
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true })
    if (cached) return cached
    throw error
  }
}
