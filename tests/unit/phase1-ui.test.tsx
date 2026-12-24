import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from '@/components/Toaster'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { CardState } from '@/db/types'
import { AppLayout } from '@/features/app-shell/AppLayout'
import { CreateDeckPage } from '@/features/decks/CreateDeckPage'
import { DeckListPage } from '@/features/decks/DeckListPage'
import { StarterDecksPage } from '@/features/decks/StarterDecksPage'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { buildBackupPayload } from '@/lib/backup'
import { clearToasts } from '@/lib/toast'
import { fillRichText } from './rich-text'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DeckListPage />} />
          <Route path="starter-decks" element={<StarterDecksPage />} />
          <Route path="decks/new" element={<CreateDeckPage />} />
          <Route path="decks/:deckId" element={<DeckDetailPage />} />
          <Route path="decks/:deckId/review" element={<ReviewPage />} />
        </Route>
      </Routes>
      <Toaster />
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  clearToasts()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('deck list page', () => {
  it('navigates to create-deck page, creates a deck with toast, and shows its due counts', async () => {
    const user = userEvent.setup()
    renderAt('/app')
    expect(
      screen.getByRole('heading', { level: 1, name: 'สำรับการ์ด' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('ยังไม่มีสำรับ')).toBeInTheDocument()

    const main = screen.getByRole('main')
    await user.click(within(main).getByRole('link', { name: 'สร้างสำรับใหม่' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'สร้างสำรับใหม่' }),
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText('ชื่อสำรับ'), 'คำศัพท์ญี่ปุ่น')
    await user.click(screen.getByRole('button', { name: 'สร้างสำรับ' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'คำศัพท์ญี่ปุ่น' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('สร้างสำรับ "คำศัพท์ญี่ปุ่น" แล้ว')).toBeInTheDocument()
    expect(await db.decks.count()).toBe(1)

    await user.click(within(main).getByRole('link', { name: 'สำรับการ์ด' }))
    const userDecksList = await screen.findByRole('list', { name: 'รายการสำรับ' })
    const row = await within(userDecksList).findByRole('listitem', {
      name: 'คำศัพท์ญี่ปุ่น',
    })
    expect(within(row).getByText('ทั้งหมด 0 การ์ด')).toBeInTheDocument()
    expect(within(row).queryByRole('link', { name: 'เริ่มทบทวน' })).toBeNull()
    expect(within(row).getByRole('link', { name: 'เพิ่มการ์ด' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/app\/decks\/[^/]+$/),
    )
  })

  it('counts new cards per deck and emits toast when renaming a deck', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Thai' })
    await createNote({ deckId: deck.id, type: 'basic-reversed', front: 'a', back: 'b' })
    await createNote({ deckId: deck.id, type: 'basic', front: 'c', back: 'd' })
    renderAt('/app')

    const userDecksList = await screen.findByRole('list', { name: 'รายการสำรับ' })
    const row = await within(userDecksList).findByRole('listitem', { name: 'Thai' })
    expect(within(row).getByText('ทั้งหมด 3 การ์ด')).toBeInTheDocument()
    // Sibling burying: only one card per note today.
    const newPill = within(row).getByText('ใหม่').parentElement
    expect(newPill).toHaveTextContent('ใหม่2')

    await user.click(within(row).getByRole('button', { name: 'เปลี่ยนชื่อ สำรับ Thai' }))
    const renameInput = screen.getByLabelText('ชื่อสำรับใหม่')
    await user.clear(renameInput)
    await user.type(renameInput, 'ภาษาไทย')
    await user.click(screen.getByRole('button', { name: 'บันทึก' }))

    expect(await screen.findByText('เปลี่ยนชื่อสำรับเป็น "ภาษาไทย" แล้ว')).toBeInTheDocument()
  })

  it('opens the ready-to-use decks page from the empty deck list', async () => {
    const user = userEvent.setup()
    renderAt('/app')

    expect(await screen.findByText('ยังไม่มีสำรับ')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'รายการสำรับพร้อมใช้งาน' })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'เลือกสำรับพร้อมใช้งาน' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'สำรับพร้อมใช้งาน' }),
    ).toBeInTheDocument()
    const starterList = screen.getByRole('list', { name: 'รายการสำรับพร้อมใช้งาน' })
    expect(within(starterList).getAllByRole('listitem')).toHaveLength(12)

    await user.click(screen.getByRole('button', { name: 'คำศัพท์สายงาน' }))
    expect(within(starterList).getAllByRole('listitem')).toHaveLength(6)

    await user.click(screen.getByRole('button', { name: 'การแพทย์' }))
    expect(within(starterList).getAllByRole('listitem')).toHaveLength(1)
  })

  it('installs a ready-to-use starter deck and emits a toast', async () => {
    const user = userEvent.setup()
    renderAt('/app/starter-decks')

    const starterList = await screen.findByRole('list', { name: 'รายการสำรับพร้อมใช้งาน' })
    const medCard = within(starterList).getByRole('listitem', {
      name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์',
    })
    await user.click(within(medCard).getByRole('button', { name: 'เพิ่มสำรับนี้' }))

    expect(
      await screen.findByText('เพิ่มสำรับ "คำศัพท์การแพทย์และกายวิภาคศาสตร์" แล้ว'),
    ).toBeInTheDocument()
    expect(await within(medCard).findByText('มีในสำรับแล้ว')).toBeInTheDocument()
    expect(within(medCard).getByRole('button', { name: 'เพิ่มซ้ำอีกชุด' })).toBeEnabled()
    expect(within(medCard).getByRole('link', { name: 'เริ่มทบทวน' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/review$/),
    )

    await user.click(screen.getByRole('button', { name: 'เปิดสำรับ' }))
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์',
      }),
    ).toBeInTheDocument()

    await user.click(
      within(screen.getByRole('main')).getByRole('link', { name: 'สำรับการ์ด' }),
    )
    const userDecksList = await screen.findByRole('list', { name: 'รายการสำรับ' })
    const installedRow = await within(userDecksList).findByRole('listitem', {
      name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์',
    })
    expect(within(installedRow).getByText('ทั้งหมด 10 การ์ด')).toBeInTheDocument()
    expect(await db.decks.count()).toBe(1)
    expect(await db.notes.count()).toBe(10)
    expect(await db.cards.count()).toBe(10)
  })

  it('cancels deck rename and delete confirmation on Escape, and undoes deck deletion via toast', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Kanji' })
    await createNote({ deckId: deck.id, type: 'basic', front: '日', back: 'sun' })
    renderAt('/app')

    const userDecksList = await screen.findByRole('list', { name: 'รายการสำรับ' })
    const row = await within(userDecksList).findByRole('listitem', { name: 'Kanji' })

    await user.click(within(row).getByRole('button', { name: 'เปลี่ยนชื่อ สำรับ Kanji' }))
    const renameInput = screen.getByLabelText('ชื่อสำรับใหม่')
    expect(renameInput).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByLabelText('ชื่อสำรับใหม่')).not.toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'เปลี่ยนชื่อ สำรับ Kanji' })).toHaveFocus()

    await user.click(within(row).getByRole('button', { name: 'ลบ สำรับ Kanji' }))
    const cancelDelete = within(row).getByRole('button', { name: 'ยกเลิก' })
    expect(cancelDelete).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'ลบ สำรับ Kanji' })).toHaveFocus()

    await user.click(within(row).getByRole('button', { name: 'ลบ สำรับ Kanji' }))
    await user.click(within(row).getByRole('button', { name: 'ยืนยันลบ' }))
    expect(await screen.findByText('ลบสำรับ "Kanji" แล้ว')).toBeInTheDocument()
    expect(await screen.findByText('ยังไม่มีสำรับ')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'เลิกทำ' }))
    expect(await screen.findByText('กู้คืนสำรับ "Kanji" แล้ว')).toBeInTheDocument()
    const restoredList = await screen.findByRole('list', { name: 'รายการสำรับ' })
    expect(
      within(restoredList).getByRole('listitem', { name: 'Kanji' }),
    ).toBeInTheDocument()
  })

  it('builds a JSON backup payload with only active decks, notes, cards, and review logs', async () => {
    const activeDeck = await createDeck({ name: 'Active' })
    const { cards } = await createNote({
      deckId: activeDeck.id,
      type: 'basic',
      front: 'q1',
      back: 'a1',
    })
    const deletedDeck = await createDeck({ name: 'Deleted' })
    await createNote({ deckId: deletedDeck.id, type: 'basic', front: 'q2', back: 'a2' })
    await db.decks.update(deletedDeck.id, { deletedAt: Date.now() })

    const payload = await buildBackupPayload()
    expect(payload.version).toBe(3)
    expect(payload.decks.map((d) => d.name)).toEqual(['Active'])
    expect(payload.notes).toHaveLength(1)
    expect(payload.cards.map((c) => c.id)).toEqual([cards[0]?.id])
    expect(payload.reviewLogs).toHaveLength(0)
  })
})

describe('deck detail page', () => {
  it('adds Basic and Basic + Reversed notes', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Vocab' })
    renderAt(`/app/decks/${deck.id}`)

    await screen.findByRole('heading', { level: 1, name: 'Vocab' })
    await fillRichText(user, screen.getByLabelText('ด้านหน้า'), 'cat')
    await fillRichText(user, screen.getByLabelText('ด้านหลัง'), 'แมว')
    await user.click(screen.getByRole('button', { name: 'เพิ่มการ์ด' }))
    expect(await screen.findByText('เพิ่มแล้ว 1 การ์ด')).toBeInTheDocument()
    expect(screen.getByLabelText('ด้านหน้า')).toHaveTextContent(/^$/)

    await user.click(screen.getByLabelText('ไป-กลับ (2 การ์ด)'))
    await fillRichText(user, screen.getByLabelText('ด้านหน้า'), 'dog')
    await fillRichText(user, screen.getByLabelText('ด้านหลัง'), 'หมา')
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(await screen.findByText('เพิ่มแล้ว 2 การ์ด')).toBeInTheDocument()

    const list = await screen.findByRole('list', { name: 'รายการโน้ต' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect(within(list).getByText('ไป-กลับ')).toBeInTheDocument()
    expect(await db.cards.count()).toBe(3)
  })

  it('edits and deletes a note with toast feedback', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Vocab' })
    await createNote({ deckId: deck.id, type: 'basic', front: 'cat', back: 'cta' })
    renderAt(`/app/decks/${deck.id}`)

    await user.click(await screen.findByRole('button', { name: 'แก้ไข โน้ต cat' }))
    const back = screen.getByLabelText('ด้านหลัง')
    expect(back).toHaveTextContent('cta')
    await fillRichText(user, back, 'แมว')
    await user.click(screen.getByRole('button', { name: 'บันทึกการแก้ไข' }))

    expect(await screen.findByText('บันทึกการแก้ไขโน้ตแล้ว')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'รายการโน้ต' })
    expect(await within(list).findByText('แมว')).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'บันทึกการแก้ไข' }),
      ).not.toBeInTheDocument(),
    )
    const [note] = await db.notes.toArray()
    expect(note?.fields.Back).toBe('<p>แมว</p>')

    await user.click(screen.getByRole('button', { name: 'ลบ โน้ต cat' }))
    await user.click(screen.getByRole('button', { name: 'ยืนยันลบ' }))
    expect(await screen.findByText('ลบโน้ตออกจากสำรับแล้ว')).toBeInTheDocument()
  })

  it('shows a message for an unknown deck', async () => {
    renderAt('/app/decks/missing')
    expect(await screen.findByRole('heading', { name: 'ไม่พบสำรับนี้' })).toBeInTheDocument()
  })
})

describe('review page', () => {
  it('hides the sidebar by default during review and allows toggling it open', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Focus' })
    renderAt(`/app/decks/${deck.id}/review`)

    expect(await screen.findByText('สำรับนี้ยังไม่มีการ์ด')).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', { name: 'เมนูหลัก' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'เปิดแถบด้านข้าง' }))
    expect(screen.getByRole('complementary', { name: 'เมนูหลัก' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ซ่อนแถบด้านข้าง' }))
    expect(
      screen.queryByRole('complementary', { name: 'เมนูหลัก' }),
    ).not.toBeInTheDocument()
  })

  it('reveals, rates with labelled intervals, undoes and finishes the day with toasts', async () => {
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
    // Each is read as its word then the interval; the key is announced as a shortcut.
    for (const [label, key] of [
      ['อีกครั้ง', '1'],
      ['ยาก', '2'],
      ['ดี', '3'],
      ['ง่าย', '4'],
    ] as const) {
      const button = screen.getByRole('button', { name: new RegExp(`^${label} \\d`) })
      expect(button).toHaveAttribute('aria-keyshortcuts', key)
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

  it('shows a non-celebratory empty-queue message when cards exist but none are due', async () => {
    const deck = await createDeck({ name: 'Scheduled' })
    const { cards } = await createNote({
      deckId: deck.id,
      type: 'basic',
      front: 'future',
      back: 'later',
    })
    const cardId = cards[0]?.id ?? ''
    await db.cards.update(cardId, {
      state: CardState.Review,
      scheduleStatus: 'review',
      due: Date.now() + 3 * 24 * 60 * 60 * 1000,
    })

    renderAt(`/app/decks/${deck.id}/review`)
    expect(await screen.findByText('ยังไม่มีการ์ดที่ถึงกำหนดทบทวน')).toBeInTheDocument()
    expect(screen.queryByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')).not.toBeInTheDocument()
  })

  it('shows the cards that came due while away when the tab is opened again', async () => {
    const deck = await createDeck({ name: 'Away' })
    const { cards } = await createNote({
      deckId: deck.id,
      type: 'basic',
      front: 'back again',
      back: 'later',
    })
    await db.cards.update(cards[0]?.id ?? '', {
      state: CardState.Review,
      scheduleStatus: 'review',
      due: Date.now() + 3 * 24 * 60 * 60 * 1000,
    })

    renderAt(`/app/decks/${deck.id}/review`)
    expect(await screen.findByText('ยังไม่มีการ์ดที่ถึงกำหนดทบทวน')).toBeInTheDocument()

    // Four days later the same tab is opened again: the card is due now.
    const later = Date.now() + 4 * 24 * 60 * 60 * 1000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later)
    try {
      document.dispatchEvent(new Event('visibilitychange'))
      expect(await screen.findByTestId('card-prompt')).toHaveTextContent('back again')
    } finally {
      clock.mockRestore()
    }
  })

  it("shows today's progress, which moves on with every answer", async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Progress' })
    const created = Date.now() - 10_000
    await createNote(
      { deckId: deck.id, type: 'basic', front: 'one?', back: '1' },
      created,
    )
    await createNote(
      { deckId: deck.id, type: 'basic', front: 'two?', back: '2' },
      created + 1,
    )
    renderAt(`/app/decks/${deck.id}/review`)

    const progress = await screen.findByRole('progressbar', { name: 'ความคืบหน้าวันนี้' })
    const at = (value: number, max: number) => {
      expect(progress).toHaveAttribute('value', String(value))
      expect(progress).toHaveAttribute('max', String(max))
    }
    at(0, 2)

    // Easy: the card leaves today's queue. 1 answered, 1 left.
    await user.keyboard(' ')
    await user.keyboard('4')
    await waitFor(() => at(1, 2))
    expect(progress).toHaveAttribute('aria-valuetext', 'ตอบแล้ว 1 ครั้ง เหลือ 1 การ์ด')

    // Again: the card stays in the queue, but the answer still counts, so the bar moves on.
    await user.keyboard(' ')
    await user.keyboard('1')
    await waitFor(() => at(2, 3))

    // Undo takes the answer back.
    await user.keyboard('{Control>}z{/Control}')
    await waitFor(() => at(1, 2))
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
