import DOMPurify from 'dompurify'

/**
 * Note fields hold HTML. These helpers are the only way field content gets into the DOM:
 * everything rendered or stored goes through `sanitizeHtml`, because imported decks carry
 * untrusted HTML (§6.5).
 */

/** Tags the editor can produce, plus a few harmless ones common in imported decks. */
const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'code',
  'pre',
  'ul',
  'ol',
  'li',
  'blockquote',
  'sub',
  'sup',
  'span',
  'div',
]

/** `data-cloze` marks a rendered cloze (`src/lib/cloze.ts`) for styling; nothing else. */
const ALLOWED_ATTR = ['data-cloze']

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false })
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** Converts plain text (one paragraph per line) to editor HTML. */
export function textToHtml(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  return trimmed
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : '<p></p>'))
    .join('')
}

const BLOCK_END = /<\/(p|div|li|pre|blockquote|ul|ol)>|<br\s*\/?>/gi

/** Visible text of an HTML field, with line breaks between blocks. For previews and checks. */
export function htmlToText(html: string): string {
  if (!html) return ''
  const template = document.createElement('template')
  template.innerHTML = sanitizeHtml(html.replace(BLOCK_END, (tag) => `${tag}\n`))
  return (template.content.textContent ?? '').replace(/\n{2,}/g, '\n').trim()
}

/** True when the field has no visible text (e.g. the editor's empty `<p></p>`). */
export function isBlankHtml(html: string): boolean {
  return htmlToText(html) === ''
}
