import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from '@/components/Toaster'
import { db } from '@/db/db'
import { createDeck, createNote, listDecks, saveDeckOptions } from '@/db/repositories'
import { AppLayout } from '@/features/app-shell/AppLayout'
import { CreateDeckPage } from '@/features/decks/CreateDeckPage'
import { DeckListPage } from '@/features/decks/DeckListPage'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { clearToasts } from '@/lib/toast'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DeckListPage />} />
          <Route path="decks/new" element={<CreateDeckPage />} />
          <Route path="decks/:deckId" element={<DeckDetailPage />} />
          <Route path="decks/:deckId/review" element={<ReviewPage />} />
        </Route>
      </Routes>
      <Toaster />
    </MemoryRouter>,
  )
}

async function deckNamed(name: string) {
  const deck = (await listDecks()).find((item) => item.name === name)
  if (!deck) throw new Error(`no deck ${name}`)
  return deck
}

async function minutes(deckId: string) {
  const [card] = await db.cards.where('deckId').equals(deckId).toArray()
  return Math.round((card!.due - card!.lastReview!) / 60_000)
}

beforeEach(async () => {
  clearToasts()
  localStorage.clear()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('deck hierarchy', () => {
  it('shows child decks inside their parent, with the parent counting them', async () => {
    const user = userEvent.setup()
    const japanese = await createDeck({ name: 'ภาษา::ญี่ปุ่น' }, 1000)
    await createDeck({ name: 'ภาษา::อังกฤษ' }, 2000)
    await createNote({ deckId: japanese.id, type: 'basic', front: 'a', back: 'b' })
    renderAt('/app')

    const decks = await screen.findByRole('list', { name: 'รายการสำรับ' })
    const parent = await within(decks).findByRole('listitem', { name: 'ภาษา' })
    expect(parent).toHaveTextContent('ทั้งหมด 1 การ์ด · สำรับย่อย 2 สำรับ')
    const children = within(parent).getByRole('list', { name: 'สำรับย่อยของ ภาษา' })
    expect(
      within(children)
        .getAllByRole('listitem')
        .filter((item) => item.parentElement === children)
        .map((item) => item.getAttribute('aria-label')),
    ).toEqual(['ญี่ปุ่น', 'อังกฤษ'])

    await user.click(within(parent).getByRole('button', { name: 'ซ่อนสำรับย่อยของ ภาษา' }))
    expect(within(parent).queryByRole('list', { name: 'สำรับย่อยของ ภาษา' })).toBeNull()
    expect(localStorage.getItem('ebbflow.collapsed-decks')).toContain(
      (await deckNamed('ภาษา')).id,
    )
    await user.click(within(parent).getByRole('button', { name: 'แสดงสำรับย่อยของ ภาษา' }))

    // Renaming a child keeps it inside its parent.
    await user.click(screen.getByRole('button', { name: 'เปลี่ยนชื่อ สำรับ ญี่ปุ่น' }))
    const input = screen.getByLabelText('ชื่อสำรับใหม่')
    expect(input).toHaveValue('ญี่ปุ่น')
    await user.clear(input)
    await user.type(input, 'Japanese')
    await user.click(screen.getByRole('button', { name: 'บันทึก' }))
    expect(await screen.findByText('เปลี่ยนชื่อสำรับเป็น "Japanese" แล้ว')).toBeInTheDocument()
    expect((await listDecks()).map((deck) => deck.name).toSorted()).toEqual(
      ['ภาษา', 'ภาษา::Japanese', 'ภาษา::อังกฤษ'].toSorted(),
    )

    await user.click(screen.getByRole('button', { name: 'ลบ สำรับ ภาษา' }))
    expect(
      screen.getByRole('alertdialog', { name: 'ยืนยันการลบสำรับ ภาษา' }),
    ).toHaveTextContent('ลบสำรับนี้ สำรับย่อย 2 สำรับ และการ์ดทั้งหมด 1 ใบ?')
  })

  it('creates a child deck from its parent page', async () => {
    const user = userEvent.setup()
    await createDeck({ name: 'ภาษา::ญี่ปุ่น' })
    const japanese = await deckNamed('ภาษา::ญี่ปุ่น')
    renderAt(`/app/decks/${japanese.id}`)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'ญี่ปุ่น' }),
    ).toBeInTheDocument()
    const path = screen.getByRole('navigation', { name: 'อยู่ในสำรับ' })
    expect(within(path).getByRole('link', { name: 'ภาษา' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'เพิ่มสำรับย่อย' }))
    const parentSelect = await screen.findByLabelText('อยู่ในสำรับ (ไม่บังคับ)')
    await waitFor(() => expect(parentSelect).toHaveTextContent(/ญี่ปุ่น/))
    await user.type(screen.getByLabelText('ชื่อสำรับ'), 'คันจิ')
    await user.click(screen.getByRole('button', { name: 'สร้างสำรับ' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'คันจิ' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('สร้างสำรับ "ภาษา › ญี่ปุ่น › คันจิ" แล้ว')).toBeInTheDocument()
    expect(
      within(screen.getByRole('navigation', { name: 'อยู่ในสำรับ' }))
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['ภาษา', 'ญี่ปุ่น'])
  })

  it("reviews a parent's child decks too, each card with its own deck's settings", async () => {
    const user = userEvent.setup()
    const parent = await createDeck({ name: 'P' })
    const child = await createDeck({ name: 'P::C' })
    await saveDeckOptions(child.id, { ...DEFAULT_DECK_CONFIG, learningSteps: ['30m'] })
    await createNote(
      { deckId: parent.id, type: 'basic', front: 'parent?', back: 'p' },
      1000,
    )
    await createNote(
      { deckId: child.id, type: 'basic', front: 'child?', back: 'c' },
      2000,
    )
    renderAt(`/app/decks/${parent.id}/review`)

    const seen: string[] = []
    for (let i = 0; i < 2; i++) {
      const prompt = await screen.findByTestId('card-prompt')
      await waitFor(() => expect(seen).not.toContain(prompt.textContent))
      seen.push(prompt.textContent ?? '')
      await user.click(screen.getByRole('button', { name: /^แสดงคำตอบ/ }))
      await user.click(screen.getByRole('button', { name: /^อีกครั้ง/ }))
      await waitFor(async () => expect(await db.reviewLogs.count()).toBe(i + 1))
    }
    expect(seen.toSorted()).toEqual(['child?', 'parent?'])

    expect(await minutes(child.id)).toBe(30)
    expect(await minutes(parent.id)).toBe(1)
  })
})
