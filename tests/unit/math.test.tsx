import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import katex from 'katex'
import { MemoryRouter, Route, Routes } from 'react-router'
import { RichContent } from '@/components/RichContent'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { ReviewPage } from '@/features/review/ReviewPage'
import { renderCloze } from '@/lib/cloze'
import { sanitizeHtml } from '@/lib/html'
import { formulaToTex, hasMath, renderMath } from '@/lib/math'

/** What a card shows: sanitised field HTML with its maths rendered. */
function show(html: string): HTMLElement {
  const element = document.createElement('div')
  element.innerHTML = renderMath(katex, sanitizeHtml(html))
  return element
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('finding maths', () => {
  it('detects inline and display maths outside code', () => {
    expect(hasMath('<p>\\(x^2\\)</p>')).toBe(true)
    expect(hasMath('<p>\\[\\sum_i i\\]</p>')).toBe(true)
    expect(hasMath('<p>costs $5 (or more)</p>')).toBe(false)
    expect(hasMath('<p><code>\\(x\\)</code></p><pre><code>\\[y\\]</code></pre>')).toBe(
      false,
    )
  })

  it('turns formula HTML back into TeX', () => {
    expect(formulaToTex('a &lt; b &amp;&amp; c<br>d')).toBe('a < b && c d')
    expect(formulaToTex('x = <strong>2</strong>')).toBe('x = 2')
  })
})

describe('rendering maths', () => {
  it('draws inline and display maths with readable MathML', () => {
    const inline = show('<p>Area: \\(\\pi r^2\\)</p>')
    expect(inline.querySelector('.katex')).not.toBeNull()
    expect(inline.querySelector('.katex-display')).toBeNull()
    expect(inline.querySelector('math annotation')).toHaveTextContent('\\pi r^2')
    expect(inline.textContent).toContain('Area:')

    const display = show('<p>\\[\\frac{a}{b}\\]</p>')
    expect(display.querySelector('.katex-display')).not.toBeNull()
  })

  it('decodes escaped characters and leaves code alone', () => {
    const element = show('<p>\\(a &lt; b\\)</p><p><code>\\(raw\\)</code></p>')
    expect(element.querySelector('math annotation')).toHaveTextContent('a < b')
    expect(element.querySelector('code')).toHaveTextContent('\\(raw\\)')
  })

  it('shows broken TeX as an error instead of throwing', () => {
    const element = show('<p>\\(\\frac{1}\\)</p>')
    expect(element.querySelector('.katex-error')).toHaveTextContent('\\frac{1}')
  })

  it('does not trust commands that add links, classes or other attributes', () => {
    const element = show(
      '<p>\\(\\href{javascript:alert(1)}{x} \\htmlData{x=1}{y} \\htmlClass{fixed}{z}\\)</p>',
    )
    expect(element.querySelector('a')).toBeNull()
    expect(element.querySelector('[data-x]')).toBeNull()
    expect(element.querySelector('.fixed')).toBeNull()
  })

  it('keeps cloze blanks and answers inside a formula', () => {
    const text = '<p>\\(E = {{c1::mc^2::energy}}\\)</p>'
    const front = show(renderCloze(text, 1, 'front'))
    expect(front.querySelector('.katex [data-cloze="blank"]')).toHaveTextContent(
      '[energy]',
    )
    expect(front.textContent).not.toContain('mc')

    const back = show(renderCloze(text, 1, 'back'))
    const answer = back.querySelector('.katex [data-cloze="answer"]')
    expect(answer).not.toBeNull()
    expect(back.querySelector('math annotation')).toHaveTextContent(
      '\\htmlData{cloze=answer}{mc^2}',
    )
  })

  it('escapes TeX characters in a cloze hint', () => {
    const front = show(renderCloze('<p>\\({{c1::x::50% & _}}\\)</p>', 1, 'front'))
    expect(front.querySelector('.katex-error')).toBeNull()
    expect(front.querySelector('[data-cloze="blank"]')).toHaveTextContent('[50% & _]')
  })
})

describe('maths in the app', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('loads KaTeX on demand inside RichContent', async () => {
    const { container } = render(<RichContent html="<p>\(x^2\)</p>" />)
    await waitFor(() => expect(container.querySelector('.katex')).not.toBeNull())
  })

  it('renders maths on the review screen', async () => {
    const deck = await createDeck({ name: 'Maths' })
    await createNote({
      deckId: deck.id,
      type: 'basic',
      front: '<p>Solve \\(x^2 = 4\\)</p>',
      back: '<p>\\[x = \\pm 2\\]</p>',
    })
    renderAt(`/app/decks/${deck.id}/review`)

    const prompt = await screen.findByTestId('card-prompt')
    await waitFor(() => expect(prompt.querySelector('.katex')).not.toBeNull())
    await userEvent.setup().keyboard(' ')
    const answer = screen.getByTestId('card-answer')
    await waitFor(() => expect(answer.querySelector('.katex-display')).not.toBeNull())
  })
})
