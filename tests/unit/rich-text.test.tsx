import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dexie } from 'dexie'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db, EbbflowDB } from '@/db/db'
import {
  createDeck,
  createDeckWithNotes,
  createNote,
  updateNote,
} from '@/db/repositories'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { RichTextEditor } from '@/features/editor/RichTextEditor'
import { ReviewPage } from '@/features/review/ReviewPage'
import { htmlToText, isBlankHtml, sanitizeHtml, textToHtml } from '@/lib/html'
import { fillRichText } from './rich-text'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/decks/:deckId" element={<DeckDetailPage />} />
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function Harness() {
  const [value, setValue] = useState('')
  return (
    <>
      <span id="label">Field</span>
      <RichTextEditor labelId="label" value={value} onChange={setValue} />
    </>
  )
}

describe('html helpers', () => {
  it('keeps editor formatting and strips scripts, handlers and unknown tags', () => {
    expect(sanitizeHtml('<p><strong>a</strong> <em>b</em> <code>c</code></p>')).toBe(
      '<p><strong>a</strong> <em>b</em> <code>c</code></p>',
    )
    expect(sanitizeHtml('<ul><li>x</li></ul><pre><code>y</code></pre>')).toBe(
      '<ul><li>x</li></ul><pre><code>y</code></pre>',
    )
    expect(sanitizeHtml('<p onclick="x()" style="color:red">hi</p>')).toBe('<p>hi</p>')
    expect(
      sanitizeHtml('<script>alert(1)</script><img src=x onerror="alert(1)">ok'),
    ).toBe('ok')
    expect(sanitizeHtml('<a href="javascript:alert(1)">link</a>')).toBe('link')
  })

  it('converts plain text to escaped paragraphs, one per line', () => {
    expect(textToHtml('a < b & c')).toBe('<p>a &lt; b &amp; c</p>')
    expect(textToHtml('line 1\n\nline 3')).toBe('<p>line 1</p><p></p><p>line 3</p>')
    expect(textToHtml('   ')).toBe('')
  })

  it('reads the visible text and detects empty fields', () => {
    expect(htmlToText('<p>one</p><ul><li>two</li><li>three</li></ul>')).toBe(
      'one\ntwo\nthree',
    )
    expect(htmlToText('<p>a &lt; b</p>')).toBe('a < b')
    expect(isBlankHtml('<p></p>')).toBe(true)
    expect(isBlankHtml('<p> </p><p><br></p>')).toBe(true)
    expect(isBlankHtml('<p>x</p>')).toBe(false)
  })
})

describe('note storage', () => {
  let database: EbbflowDB

  beforeEach(() => {
    database = new EbbflowDB(`rich-text-${crypto.randomUUID()}`)
  })

  afterEach(async () => {
    database.close()
    await Dexie.delete(database.name)
  })

  it('upgrades v1 plain-text notes to HTML', async () => {
    const name = database.name
    database.close()
    await Dexie.delete(name)

    const v1 = new Dexie(name)
    v1.version(1).stores({ notes: 'id, deckId, *tags, updatedAt' })
    await v1.table('notes').add({
      id: 'n1',
      deckId: 'd1',
      type: 'basic',
      fields: { Front: 'x < y\nsecond line', Back: 'แมว' },
      tags: [],
      createdAt: 1,
      updatedAt: 1,
    })
    v1.close()

    database = new EbbflowDB(name)
    const note = await database.notes.get('n1')
    expect(note?.fields).toEqual({
      Front: '<p>x &lt; y</p><p>second line</p>',
      Back: '<p>แมว</p>',
    })
  })

  it('sanitises fields and rejects ones with no visible text', async () => {
    const deck = await createDeck({ name: 'D' }, 1, database)
    const { note } = await createNote(
      {
        deckId: deck.id,
        type: 'basic',
        front: '<p><strong>cat</strong><img src=x onerror="alert(1)"></p>',
        back: '<p>แมว</p>',
      },
      1,
      database,
    )
    expect(note.fields.Front).toBe('<p><strong>cat</strong></p>')

    await expect(
      createNote(
        { deckId: deck.id, type: 'basic', front: '<p></p>', back: 'x' },
        1,
        database,
      ),
    ).rejects.toThrow('กรุณากรอกข้อความด้านหน้า')
    await expect(updateNote(note.id, { back: '<p> </p>' }, 2, database)).rejects.toThrow(
      'กรุณากรอกข้อความด้านหลัง',
    )
  })

  it('stores starter-deck plain text as escaped HTML', async () => {
    const { deck } = await createDeckWithNotes(
      {
        name: 'Starter',
        notes: [{ type: 'basic', front: '<b>not bold</b>', back: 'a\nb' }],
      },
      1,
      database,
    )
    const [note] = await database.notes.where('deckId').equals(deck.id).toArray()
    expect(note?.fields).toEqual({
      Front: '<p>&lt;b&gt;not bold&lt;/b&gt;</p>',
      Back: '<p>a</p><p>b</p>',
    })
  })
})

describe('rich text in the app', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('formats text with the toolbar and saves it as HTML', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Vocab' })
    renderAt(`/app/decks/${deck.id}`)

    const front = await screen.findByLabelText('ด้านหน้า')
    await fillRichText(user, front, 'cat')
    await user.keyboard('{Control>}a{/Control}')
    const toolbar = within(screen.getAllByRole('toolbar', { name: 'จัดรูปแบบข้อความ' })[0]!)
    const bold = toolbar.getByRole('button', { name: 'ตัวหนา' })
    await user.click(bold)
    expect(bold).toHaveAttribute('aria-pressed', 'true')

    await fillRichText(user, screen.getByLabelText('ด้านหลัง'), 'แมว')
    await user.keyboard('{Control>}{Enter}{/Control}')

    await waitFor(async () => expect(await db.notes.count()).toBe(1))
    const [note] = await db.notes.toArray()
    expect(note?.fields).toEqual({
      Front: '<p><strong>cat</strong></p>',
      Back: '<p>แมว</p>',
    })
  })

  it('moves through the toolbar with arrow keys from a single tab stop', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    const buttons = within(screen.getByRole('toolbar')).getAllByRole('button')
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1)
    buttons[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(buttons[1]).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(buttons.at(-1)).toHaveFocus()
    await user.keyboard('{Home}')
    expect(buttons[0]).toHaveFocus()
  })

  it('renders formatted cards and never runs card HTML', async () => {
    const deck = await createDeck({ name: 'Review' })
    await createNote({
      deckId: deck.id,
      type: 'basic',
      front: '<p>What is <em>FSRS</em>?</p>',
      back: '<ul><li>a scheduler</li></ul>',
    })
    // Simulate an imported note that bypassed the repository.
    const [note] = await db.notes.toArray()
    await db.notes.update(note!.id, {
      'fields.Front':
        '<p>What is <em>FSRS</em>?</p><img src=x onerror="window.ebbflowPwned=1">',
    })
    renderAt(`/app/decks/${deck.id}/review`)

    const prompt = await screen.findByTestId('card-prompt')
    expect(prompt.querySelector('em')).toHaveTextContent('FSRS')
    expect(prompt.querySelector('img')).toBeNull()
    expect((window as unknown as { ebbflowPwned?: number }).ebbflowPwned).toBeUndefined()

    await userEvent.setup().keyboard(' ')
    expect(screen.getByTestId('card-answer').querySelector('li')).toHaveTextContent(
      'a scheduler',
    )
  })
})
