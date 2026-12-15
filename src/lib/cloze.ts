/**
 * Cloze deletions (§6.5): `{{c1::answer}}` or `{{c1::answer::hint}}` inside a note's HTML
 * `Text` field. A cloze note yields one card per cloze number; card ordinal `n` tests
 * `c<n>`. The active cloze is blanked on the front and highlighted on the back; the others
 * are shown in full. Output still goes through `sanitizeHtml` (via `RichContent`), which
 * keeps the `data-cloze` attribute used for styling.
 */

const CLOZE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g

export type ClozeSide = 'front' | 'back'

/** Calls `render` for each valid cloze (number ≥ 1); anything else is left as written. */
function replaceClozes(
  html: string,
  render: (n: number, answer: string, hint: string | undefined) => string,
): string {
  return html.replace(CLOZE, (match, num: string, answer: string, hint?: string) => {
    const n = Number(num)
    return n >= 1 ? render(n, answer, hint) : match
  })
}

/** Distinct cloze numbers in the text, ascending. Each becomes one card. */
export function clozeNumbers(html: string): number[] {
  const numbers = new Set<number>()
  replaceClozes(html, (n) => {
    numbers.add(n)
    return ''
  })
  return [...numbers].toSorted((a, b) => a - b)
}

/** The number a new cloze should take: one past the highest in use. */
export function nextClozeNumber(html: string): number {
  return Math.max(0, ...clozeNumbers(html)) + 1
}

/** One card's side: cloze `active` blanked (front) or highlighted (back), the rest shown. */
export function renderCloze(html: string, active: number, side: ClozeSide): string {
  return replaceClozes(html, (n, answer, hint) => {
    if (n !== active) return answer
    if (side === 'back') return `<span data-cloze="answer">${answer}</span>`
    return `<span data-cloze="blank">[${hint?.trim() ? hint : '...'}]</span>`
  })
}

/** The text with every cloze filled in, e.g. for the note list. */
export function revealClozes(html: string): string {
  return replaceClozes(html, (_n, answer) => answer)
}
