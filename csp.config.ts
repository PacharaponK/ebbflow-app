import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * The content security policy: each built page gets a <meta> tag that allows only this
 * site's own files, plus the exact inline scripts that page holds (by their SHA-256), so an
 * injected script cannot run. A <meta> policy is used because those inline scripts change
 * with every build; what a <meta> cannot set (frame-ancestors) is a header in vercel.json.
 *
 * Exceptions, and why:
 * - 'wasm-unsafe-eval': the Anki reader (SQLite) and the FSRS trainer are WebAssembly.
 * - style 'unsafe-inline': card fields keep the style="" attributes Anki and pasted text bring.
 * - blob: images, sounds and workers come from the cards' stored files.
 * - data: fonts are inlined into the styles.
 */
export function contentSecurityPolicy(scriptHashes: readonly string[]): string {
  const scripts = [...new Set(scriptHashes)].map((hash) => `'sha256-${hash}'`)
  return [
    "default-src 'self'",
    ['script-src', "'self'", "'wasm-unsafe-eval'", ...scripts].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi

/** True for scripts a browser runs: no type, a JavaScript type or a module. */
function runs(attributes: string): boolean {
  const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attributes)?.[1]?.toLowerCase()
  return !type || type === 'module' || type.includes('javascript')
}

/** The SHA-256 (base64) of each inline script in the page that a browser would run. */
export function inlineScriptHashes(html: string): string[] {
  return [...html.matchAll(SCRIPT)]
    .filter(([, attributes = '', body = '']) => runs(attributes) && body !== '')
    .map(([, , body = '']) => createHash('sha256').update(body, 'utf8').digest('base64'))
}

/** The page with its policy as the first thing in <head>, before any script can run. */
export function withContentSecurityPolicy(html: string): string {
  if (/http-equiv=["']?Content-Security-Policy/i.test(html)) {
    throw new Error('CSP: the page already has a policy')
  }
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html.replace(SCRIPT, ''))) {
    throw new Error('CSP: an inline event handler (onclick="…") would be blocked')
  }
  const meta = `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(inlineScriptHashes(html))}"/>`
  const head = /<head\b[^>]*>/i.exec(html)
  if (!head) throw new Error('CSP: the page has no <head>')
  const at = head.index + head[0].length
  // The charset has to stay first: it must come within the first 1024 bytes.
  const charset = /^\s*<meta\s+charset\s*=[^>]*>/i.exec(html.slice(at))
  const insertAt = at + (charset?.[0].length ?? 0)
  return html.slice(0, insertAt) + meta + html.slice(insertAt)
}

async function htmlFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true })
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

/** Adds the policy to every page in the build; returns how many pages it wrote. */
export async function addContentSecurityPolicy(clientDir: string): Promise<number> {
  const files = await htmlFiles(clientDir)
  await Promise.all(
    files.map(async (file) =>
      writeFile(file, withContentSecurityPolicy(await readFile(file, 'utf8'))),
    ),
  )
  return files.length
}
