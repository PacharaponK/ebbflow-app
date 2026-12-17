// Serves build/client the way Vercel does, driven by vercel.json, so `npm run preview`
// exercises the real production routing: static files first, then rewrites,
// then 404.html with a 404 status. Headers and trailing-slash redirects are applied too.
//
// Supported vercel.json subset: "rewrites" and "headers" whose "source" is a plain path or a
// path with "(.*)" groups, plus "trailingSlash": false. Extend it if vercel.json grows.
import { createBrotliCompress, constants } from 'node:zlib'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const clientDir = path.join(root, 'build', 'client')
const config = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'))
const port = Number(process.env.PORT ?? 4173)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.data': 'text/x-script',
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** "/app/(.*)" → /^\/app\/(.*)$/ : literal text escaped, "(.*)" kept as a wildcard group. */
const toRegExp = (source) =>
  new RegExp(`^${source.split('(.*)').map(escapeRegExp).join('(.*)')}$`)
const rewrites = (config.rewrites ?? []).map((r) => ({
  re: toRegExp(r.source),
  to: r.destination,
}))
const headerRules = (config.headers ?? []).map((h) => ({
  re: toRegExp(h.source),
  headers: h.headers,
}))

async function findFile(urlPath) {
  const safe = path.normalize(decodeURIComponent(urlPath)).replace(/^[/\\]+/, '')
  const base = path.join(clientDir, safe)
  if (base !== clientDir && !base.startsWith(clientDir + path.sep)) return null
  for (const candidate of [base, path.join(base, 'index.html')]) {
    try {
      if ((await stat(candidate)).isFile()) return candidate
    } catch {
      // try the next candidate
    }
  }
  return null
}

const api =
  process.env.EBBFLOW_API === 'true' ? (await import('../server/api.mjs')).api : null
createServer(async (req, res) => {
  let pathname
  try {
    pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    decodeURIComponent(pathname)
  } catch {
    res.writeHead(400)
    return res.end()
  }
  if (api && pathname.startsWith('/api/')) return api(req, res, pathname)

  if (config.trailingSlash === false && pathname.length > 1 && pathname.endsWith('/')) {
    res.writeHead(308, { Location: pathname.replace(/\/+$/, '') })
    return res.end()
  }

  for (const rule of headerRules) {
    if (rule.re.test(pathname))
      for (const { key, value } of rule.headers) res.setHeader(key, value)
  }

  let status = 200
  let file = await findFile(pathname)
  if (!file) {
    const rewrite = rewrites.find((r) => r.re.test(pathname))
    if (rewrite) file = await findFile(rewrite.to)
  }
  if (!file) {
    status = 404
    file = path.join(clientDir, '404.html')
  }

  const compress =
    /\.(?:js|css|html|wasm|svg|json)$/.test(file) &&
    /\bbr\b/.test(req.headers['accept-encoding'] ?? '')
  if (compress) res.setHeader('Content-Encoding', 'br')
  res.setHeader('Vary', 'Accept-Encoding')
  res.writeHead(status, {
    'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
  })
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file)
  if (compress)
    stream
      .pipe(createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }))
      .pipe(res)
  else stream.pipe(res)
}).listen(port, () => {
  console.log(`Serving build/client like Vercel at http://localhost:${port}`)
})
