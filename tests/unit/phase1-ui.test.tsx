import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { CardState } from '@/db/types'
import { DeckListPage } from '@/features/decks/DeckListPage'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { ReviewPage } from '@/features/review/ReviewPage'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app" element={<DeckListPage />} />
        <Route path="/app/decks/:deckId" element={<DeckDetailPage />} />
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('deck list page', () => {
  it('creates a deck and shows its due counts', async () => {
    const user = userEvent.setup()
    renderAt('/app')
    expect(
      screen.getByRole('heading', { level: 1, name: 'สำรับการ์ด' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('ยังไม่มีสำรับ')).toBeInTheDocument()

    await user.type(screen.getByLabelText('ชื่อสำรับ'), 'คำศัพท์ญี่ปุ่น')
    await user.click(screen.getByRole('button', { name: 'สร้างสำรับ' }))

    const row = await screen.findByRole('listitem', { name: 'คำศัพท์ญี่ปุ่น' })
    expect(within(row).getByText('ทั้งหมด 0 การ์ด')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'เริ่มทบทวน' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/app\/decks\/.+\/review$/),
    )
    expect(await db.decks.count()).toBe(1)
  })

  it('counts new cards per deck', async () => {
    const deck = await createDeck({ name: 'Thai' })
    await createNote({ deckId: deck.id, type: 'basic-reversed', front: 'a', back: 'b' })
    await createNote({ deckId: deck.id, type: 'basic', front: 'c', back: 'd' })
    renderAt('/app')

    const row = await screen.findByRole('listitem', { name: 'Thai' })
    expect(within(row).getByText('ทั้งหมด 3 การ์ด')).toBeInTheDocument()
    // Sibling burying: only one card per note today.
    const newPill = within(row).getByText('ใหม่').parentElement
    expect(newPill).toHaveTextContent('ใหม่2')
  })
})

describe('deck detail page', () => {
  it('adds Basic and Basic + Reversed notes', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Vocab' })
    renderAt(`/app/decks/${deck.id}`)

    await screen.findByRole('heading', { level: 1, name: 'Vocab' })
    await user.type(screen.getByLabelText('ด้านหน้า'), 'cat')
    await user.type(screen.getByLabelText('ด้านหลัง'), 'แมว')
    await user.click(screen.getByRole('button', { name: 'เพิ่มการ์ด' }))
    expect(await screen.findByText('เพิ่มแล้ว 1 การ์ด')).toBeInTheDocument()
    expect(screen.getByLabelText('ด้านหน้า')).toHaveValue('')

    await user.click(screen.getByLabelText('ไป-กลับ (2 การ์ด)'))
    await user.type(screen.getByLabelText('ด้านหน้า'), 'dog')
    await user.type(screen.getByLabelText('ด้านหลัง'), 'หมา')
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(await screen.findByText('เพิ่มแล้ว 2 การ์ด')).toBeInTheDocument()

    const list = await screen.findByRole('list', { name: 'รายการโน้ต' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect(within(list).getByText('ไป-กลับ')).toBeInTheDocument()
    expect(await db.cards.count()).toBe(3)
  })

  it('edits a note', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Vocab' })
    await createNote({ deckId: deck.id, type: 'basic', front: 'cat', back: 'cta' })
    renderAt(`/app/decks/${deck.id}`)

    await user.click(await screen.findByRole('button', { name: 'แก้ไขโน้ต cat' }))
    const back = screen.getByLabelText('ด้านหลัง')
    expect(back).toHaveValue('cta')
    await user.clear(back)
    await user.type(back, 'แมว')
    await user.click(screen.getByRole('button', { name: 'บันทึกการแก้ไข' }))

    const list = screen.getByRole('list', { name: 'รายการโน้ต' })
    expect(await within(list).findByText('แมว')).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'บันทึกการแก้ไข' }),
      ).not.toBeInTheDocument(),
    )
    const [note] = await db.notes.toArray()
    expect(note?.fields.Back).toBe('แมว')
  })

  it('shows a message for an unknown deck', async () => {
    renderAt('/app/decks/missing')
    expect(await screen.findByRole('heading', { name: 'ไม่พบสำรับนี้' })).toBeInTheDocument()
  })
})

describe('review page', () => {
  it('reveals, rates with labelled intervals, undoes and finishes the day', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Review me' })
    // Distinct creation times so new cards come out in a fixed order.
    const created = Date.now() - 10_000
    await createNote(
      { deckId: deck.id, type: 'basic', front: 'first?', back: 'one' },
      created,
    )
    await createNote(
      { deckId: deck.id, type: 'basic', front: 'second?', back: 'two' },
      created + 1,
    )
    renderAt(`/app/decks/${deck.id}/review`)

    const prompt = await screen.findByTestId('card-prompt')
    expect(prompt).toHaveTextContent('first?')
    expect(screen.queryByTestId('card-answer')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'เลิกทำ' })).toBeDisabled()

    // Space reveals the answer and the four rating buttons, each with its next interval.
    await user.keyboard(' ')
    expect(screen.getByTestId('card-answer')).toHaveTextContent('one')
    for (const label of ['อีกครั้ง (1)', 'ยาก (2)', 'ดี (3)', 'ง่าย (4)']) {
      const button = screen.getByRole('button', {
        name: new RegExp(`^${label.replace(/[()]/g, '\\$&')} · \\d`),
      })
      expect(button).toBeInTheDocument()
    }

    // 3 = Good: the card is stored with one rep and a log is appended.
    await user.keyboard('3')
    await waitFor(async () => expect(await db.reviewLogs.count()).toBe(1))
    const firstId = (await db.reviewLogs.toArray())[0]?.cardId ?? ''
    expect((await db.cards.get(firstId))?.reps).toBe(1)

    // Ctrl+Z restores the card exactly and removes the log.
    await user.keyboard('{Control>}z{/Control}')
    await waitFor(async () => expect(await db.reviewLogs.count()).toBe(0))
    expect((await db.cards.get(firstId))?.state).toBe(CardState.New)
    expect(await screen.findByTestId('card-prompt')).toHaveTextContent('first?')

    // Answer Easy until the day is done.
    for (let i = 0; i < 10; i++) {
      if (screen.queryByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')) break
      await screen.findByTestId('card-prompt')
      await user.keyboard(' ')
      await screen.findByTestId('card-answer')
      await user.keyboard('4')
      await waitFor(() =>
        expect(screen.queryByTestId('card-answer')).not.toBeInTheDocument(),
      )
    }
    expect(await screen.findByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')).toBeInTheDocument()
    expect(await db.reviewLogs.count()).toBeGreaterThanOrEqual(2)
    expect((await db.cards.toArray()).every((c) => c.state === CardState.Review)).toBe(
      true,
    )
  })

  it('prompts to add cards to an empty deck', async () => {
    const deck = await createDeck({ name: 'Empty' })
    renderAt(`/app/decks/${deck.id}/review`)
    expect(await screen.findByText('สำรับนี้ยังไม่มีการ์ด')).toBeInTheDocument()
  })

  it('shows the reverse side as the prompt for reversed cards', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Rev' })
    const { cards } = await createNote({
      deckId: deck.id,
      type: 'basic-reversed',
      front: 'cat',
      back: 'แมว',
    })
    // Suspend the forward card so the reverse card is the one shown.
    await db.cards.update(cards[0]?.id ?? '', { suspended: true })
    renderAt(`/app/decks/${deck.id}/review`)
    expect(await screen.findByTestId('card-prompt')).toHaveTextContent('แมว')
    await user.keyboard(' ')
    expect(screen.getByTestId('card-answer')).toHaveTextContent('cat')
  })
})
