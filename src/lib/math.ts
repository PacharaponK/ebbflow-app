import type Katex from 'katex'
import { escapeHtml } from './html'

/**
 * Maths in note fields (§6.5): `\( … \)` inline and `\[ … \]` on its own line, as in Anki.
 * Fields keep the TeX as plain text; it becomes KaTeX only on screen. KaTeX is large, so it
 * is loaded on first use (`loadKatex`) and `renderMath` takes the loaded module.
 *
 * `renderMath` runs on HTML that `sanitizeHtml` has already cleaned, and its KaTeX output is
 * not sanitised again (that would strip KaTeX's classes and styles). KaTeX escapes what it
 * prints, and `trust` only lets through `\htmlData{cloze=…}`, used for clozes in maths.
 */

type KatexModule = typeof Katex

const MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g

/** `<pre>` and `<code>` blocks: maths there is left as typed (e.g. regular expressions). */
const CODE = /(<pre[\s>][\s\S]*?<\/pre>|<code[\s>][\s\S]*?<\/code>)/i

/** A rendered cloze (`src/lib/cloze.ts`) inside a formula. */
const CLOZE_SPAN = /<span data-cloze="(blank|answer)">([\s\S]*?)<\/span>/g

const CLOZE_KINDS = new Set(['blank', 'answer'])

/** True when the field has maths outside code, so KaTeX is worth loading. */
export function hasMath(html: string): boolean {
  return html
    .split(CODE)
    .some((part, index) => index % 2 === 0 && new RegExp(MATH.source).test(part))
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

/** Undoes the escaping in sanitised HTML text, so `a &lt; b` reaches KaTeX as `a < b`. */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const point =
        code[1] === 'x' || code[1] === 'X'
          ? Number.parseInt(code.slice(2), 16)
          : Number(code.slice(1))
      return Number.isFinite(point) ? String.fromCodePoint(point) : match
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match
  })
}

/** HTML of a formula to TeX: line breaks become spaces, other tags are dropped. */
function htmlToTex(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ''))
}

const TEX_TEXT_ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  $: '\\$',
  '&': '\\&',
  '#': '\\#',
  '%': '\\%',
  _: '\\_',
  '^': '\\textasciicircum{}',
  '~': '\\textasciitilde{}',
}

/** Plain text for `\text{…}`, with TeX's special characters escaped. */
function escapeTexText(text: string): string {
  return text.replace(/[\\{}$&#%_^~]/g, (char) => TEX_TEXT_ESCAPES[char] ?? char)
}

/**
 * A formula's HTML to TeX. A cloze blank (`[...]` or `[hint]`) becomes text, and an answer
 * stays TeX; both are wrapped in `\htmlData{cloze=…}` so they keep the cloze styling.
 */
export function formulaToTex(html: string): string {
  return htmlToTex(
    html.replace(CLOZE_SPAN, (_match, kind: string, inner: string) => {
      const body =
        kind === 'blank' ? `\\text{${escapeTexText(htmlToTex(inner))}}` : htmlToTex(inner)
      // Escaped so the outer tag-stripping pass leaves the command alone.
      return escapeHtml(`\\htmlData{cloze=${kind}}{${body}}`)
    }),
  )
}

function renderFormula(katex: KatexModule, html: string, displayMode: boolean): string {
  const tex = formulaToTex(html)
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      output: 'htmlAndMathml',
      // Not LaTeX documents: allow Thai text in formulas and the \htmlData extension
      // (still limited by `trust`) without console warnings.
      strict: 'ignore',
      trust: (context) =>
        context.command === '\\htmlData' &&
        Object.entries(context.attributes).every(
          ([key, value]) => key === 'data-cloze' && CLOZE_KINDS.has(value),
        ),
    })
  } catch {
    // throwOnError: false covers bad TeX; anything else shows the source as typed.
    return `<code>${escapeHtml(tex)}</code>`
  }
}

/** Replaces the maths in sanitised field HTML with KaTeX. Code blocks are left alone. */
export function renderMath(katex: KatexModule, html: string): string {
  return html
    .split(CODE)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(MATH, (_match, display?: string, inline?: string) =>
            display !== undefined
              ? renderFormula(katex, display, true)
              : renderFormula(katex, inline ?? '', false),
          ),
    )
    .join('')
}

let katexPromise: Promise<KatexModule> | null = null

/** Loads KaTeX and its stylesheet once; later calls share the same promise. */
export function loadKatex(): Promise<KatexModule> {
  katexPromise ??= Promise.all([
    import('katex'),
    import('katex/dist/katex-swap.min.css'),
  ]).then(([module]) => module.default)
  return katexPromise
}
