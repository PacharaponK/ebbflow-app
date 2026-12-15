import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dexie } from 'dexie'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db, EbbflowDB } from '@/db/db'
import { createDeck, createNote, listCardsByDeck, updateNote } from '@/db/repositories'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { clozeNumbers, nextClozeNumber, renderCloze, revealClozes } from '@/lib/cloze'
import { sanitizeHtml } from '@/lib/html'
import { fillRichText } from './rich-text'

const NOW = new Date('2026-03-10T12:00:00').getTime()
const TOKYO = '<p>{{c1::Tokyo}} is the capital of {{c2::Japan::country}}.</p>'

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

describe('cloze parsing', () => {
  it('finds distinct cloze numbers in order', () => {
    expect(clozeNumbers(TOKYO)).toEqual([1, 2])
    expect(clozeNumbers('{{c3::a}} {{c1::b}} {{c3::c}}')).toEqual([1, 3])
    expect(clozeNumbers('no clozes, {{c0::zero}} or {{x1::bad}}')).toEqual([])
    expect(nextClozeNumber(TOKYO)).toBe(3)
    expect(nextClozeNumber('')).toBe(1)
  })

  it('blanks the active cloze on the front, using the hint when there is one', () => {
    expect(renderCloze(TOKYO, 1, 'front')).toBe(
      '<p><span data-cloze="blank">[...]</span> is the capital of Japan.</p>',
    )
    expect(renderCloze(TOKYO, 2, 'front')).toBe(
      '<p>Tokyo is the capital of <span data-cloze="blank">[country]</span>.</p>',
    )
  })

  it('highlights the active cloze on the back and shows the others in full', () => {
    expect(renderCloze(TOKYO, 2, 'back')).toBe(
      '<p>Tokyo is the capital of <span data-cloze="answer">Japan</span>.</p>',
    )
    expect(revealClozes(TOKYO)).toBe('<p>Tokyo is the capital of Japan.</p>')
  })

  it('keeps formatting inside a cloze and survives sanitising', () => {
    const html = renderCloze('<p>{{c1::<strong>bold</strong>}}</p>', 1, 'back')
    expect(sanitizeHtml(html)).toBe(
      '<p><span data-cloze="answer"><strong>bold</strong></span></p>',
    )
    // Other data attributes are still stripped.
    expect(sanitizeHtml('<span data-x="1" class="fixed">a</span>')).toBe('<span>a</span>')
  })
})

describe('cloze notes in the database', () => {
  let database: EbbflowDB

  beforeEach(() => {
    database = new EbbflowDB(`cloze-test-${crypto.randomUUID()}`)
  })

  afterEach(async () => {
    database.close()
    await Dexie.delete(database.name)
  })

  it('creates one card per cloze number, with ordinal n for c<n>', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    const { note, cards } = await createNote(
      { deckId: deck.id, type: 'cloze', text: TOKYO, extra: '<p></p>' },
      NOW,
      database,
    )
    expect(note.fields).toEqual({ Text: TOKYO, Extra: '' })
    expect(cards.map((card) => card.ordinal)).toEqual([1, 2])
  })

  it('rejects text with no cloze without writing anything', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    await expect(
      createNote({ deckId: deck.id, type: 'cloze', text: '<p>Tokyo</p>' }, NOW, database),
    ).rejects.toThrow('ยังไม่มีคำที่ซ่อนไว้')
    expect(await database.notes.count()).toBe(0)
  })

  it('adds and removes cards as clozes change, keeping review history', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    const { note, cards } = await createNote(
      { deckId: deck.id, type: 'cloze', text: TOKYO },
      NOW,
      database,
    )
    const [c1, c2] = cards

    const dropped = await updateNote(
      note.id,
      { text: '<p>{{c1::Tokyo}} is a city; {{c3::Osaka}} too.</p>' },
      NOW + 1,
      database,
    )
    expect(dropped.cards.map((card) => card.ordinal)).toEqual([1, 3])
    expect(dropped.cards[0]?.id).toBe(c1?.id)
    expect(await listCardsByDeck(deck.id, database)).toHaveLength(2)

    const restored = await updateNote(
      note.id,
      { text: TOKYO, extra: '<p>Since 1868</p>' },
      NOW + 2,
      database,
    )
    expect(restored.cards.map((card) => card.ordinal)).toEqual([1, 2])
    expect(restored.cards[1]?.id).toBe(c2?.id)
    expect(restored.note.fields.Extra).toBe('<p>Since 1868</p>')
  })

  it('does not convert a cloze note into a basic one', async () => {
    const deck = await createDeck({ name: 'Geo' }, NOW, database)
    const { note } = await createNote(
      { deckId: deck.id, type: 'cloze', text: TOKYO },
      NOW,
      database,
    )
    await expect(
      updateNote(note.id, { type: 'basic' }, NOW + 1, database),
    ).rejects.toThrow('เปลี่ยนประเภทของโน้ตเติมคำไม่ได้')
  })
})

describe('cloze notes in the app', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('hides a word with the toolbar, previews each card and saves', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Geo' })
    renderAt(`/app/decks/${deck.id}`)

    await user.click(await screen.findByText('เติมคำ (1 การ์ดต่อช่อง)'))
    expect(screen.getByText(/เลือกคำในข้อความแล้วกด/)).toBeInTheDocument()

    const text = screen.getByLabelText('ข้อความ')
    await fillRichText(user, text, 'Tokyo')
    await user.keyboard('{Control>}a{/Control}')
    await user.click(screen.getByRole('button', { name: 'ซ่อนคำที่เลือก' }))
    await waitFor(() => expect(text).toHaveTextContent('{{c1::Tokyo}}'))

    const preview = screen.getByRole('list', { name: 'ตัวอย่างการ์ด' })
    expect(within(preview).getAllByRole('listitem')).toHaveLength(1)
    expect(preview).toHaveTextContent('[...]')
    await user.click(screen.getByRole('button', { name: 'แสดงคำตอบ' }))
    expect(preview).toHaveTextContent('Tokyo')
    expect(preview).not.toHaveTextContent('[...]')

    await user.click(screen.getByRole('button', { name: 'เพิ่มการ์ด' }))
    await waitFor(async () => expect(await db.cards.count()).toBe(1))
    const [note] = await db.notes.toArray()
    expect(note).toMatchObject({
      type: 'cloze',
      fields: { Text: '<p>{{c1::Tokyo}}</p>', Extra: '' },
    })

    // The list shows the sentence filled in, and edits stay cloze-only.
    const notes = await screen.findByRole('list', { name: 'รายการโน้ต' })
    const row = within(notes).getByRole('listitem')
    expect(row).toHaveTextContent('Tokyo')
    expect(row).toHaveTextContent('เติมคำ')
    expect(row).not.toHaveTextContent('{{c1::')
    await user.click(within(row).getByRole('button', { name: /แก้ไข/ }))
    const editForm = await screen.findByRole('form', { name: 'แก้ไขโน้ต' })
    expect(within(editForm).queryByText('พื้นฐาน (1 การ์ด)')).toBeNull()
  })

  it('reviews a cloze card: blank first, then the answer and extra text', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Geo' })
    const { cards } = await createNote({
      deckId: deck.id,
      type: 'cloze',
      text: TOKYO,
      extra: '<p>Since 1868</p>',
    })
    // Suspend c1 so the c2 card is the one shown.
    await db.cards.update(cards[0]!.id, { suspended: true })
    renderAt(`/app/decks/${deck.id}/review`)

    const prompt = await screen.findByTestId('card-prompt')
    expect(prompt).toHaveTextContent('Tokyo is the capital of [country].')
    expect(screen.getByText(/ช่องที่ 2/)).toBeInTheDocument()

    await user.keyboard(' ')
    expect(prompt).toHaveTextContent('Tokyo is the capital of Japan.')
    expect(prompt.querySelector('[data-cloze="answer"]')).toHaveTextContent('Japan')
    expect(screen.getByTestId('card-answer')).toHaveTextContent('Since 1868')
  })

  it('shows no answer block for a cloze without extra text', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Geo' })
    await createNote({ deckId: deck.id, type: 'cloze', text: '<p>{{c1::Tokyo}}</p>' })
    renderAt(`/app/decks/${deck.id}/review`)

    const prompt = await screen.findByTestId('card-prompt')
    await user.keyboard(' ')
    expect(prompt).toHaveTextContent('Tokyo')
    expect(prompt).toHaveFocus()
    expect(screen.queryByTestId('card-answer')).toBeNull()
  })
})
