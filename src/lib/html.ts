import DOMPurify from 'dompurify'
import { isMediaName } from './media-name'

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
  'img',
]

/**
 * `data-cloze` marks a rendered cloze (`src/lib/cloze.ts`) for styling. `src` and `alt` are
 * for images, and `src` must name a stored image (see the hook below).
 */
const ALLOWED_ATTR = ['data-cloze', 'src', 'alt']

// An image may only show a stored file (`src/lib/media.ts`): web links would leak what is
// being studied and `data:` URLs would bloat fields. Images left without a source go.
// Only where DOMPurify works (a browser): pre-rendering on the server has no DOM, and never
// sanitises note fields.
if (DOMPurify.isSupported) {
  DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
    if (
      data.attrName === 'src' &&
      (node.nodeName !== 'IMG' || !isMediaName(data.attrValue))
    ) {
      data.keepAttr = false
    }
  })
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName === 'IMG' && !node.hasAttribute('src')) node.remove()
  })
}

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

/** True when the field shows nothing: no text and no image (e.g. the editor's `<p></p>`). */
export function isBlankHtml(html: string): boolean {
  return htmlToText(html) === '' && !/<img\b/i.test(sanitizeHtml(html))
}

/** Replaces `[sound:…]` references with a space, for text that does not play them. */
export const stripSounds = (html: string): string =>
  html.replace(/\[sound:[^\]]*\]/g, ' ')

/** One-line text for lists and labels; an image shows as "(รูปภาพ)", a sound as "(เสียง)". */
export function previewText(html: string): string {
  const withoutSounds = stripSounds(html)
  const text = htmlToText(withoutSounds).replace(/[ \t]{2,}/g, ' ')
  const marks = [
    ...(/<img\b/i.test(sanitizeHtml(html)) ? ['(รูปภาพ)'] : []),
    ...(withoutSounds === html ? [] : ['(เสียง)']),
  ]
  return [text, ...marks].filter(Boolean).join(' ')
}
