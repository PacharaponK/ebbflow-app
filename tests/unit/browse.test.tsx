import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from '@/components/Toaster'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { AppLayout } from '@/features/app-shell/AppLayout'
import { BrowsePage } from '@/features/browse/BrowsePage'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { clearToasts } from '@/lib/toast'
import { chooseOption } from './select'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app" element={<AppLayout />}>
          <Route path="browse" element={<BrowsePage />} />
          <Route path="decks/:deckId" element={<DeckDetailPage />} />
        </Route>
      </Routes>
      <Toaster />
    </MemoryRouter>,
  )
}

async function seed() {
  const lang = await createDeck({ name: 'Language' })
  const med = await createDeck({ name: 'Medicine' })
  await createNote({
    deckId: lang.id,
    type: 'basic-reversed',
    front: 'cat',
    back: 'แมว',
    tags: ['animal'],
  })
  await createNote({
    deckId: lang.id,
    type: 'basic',
    front: 'dog',
    back: 'หมา',
    tags: ['animal'],
  })
  await createNote({ deckId: med.id, type: 'basic', front: 'heart', back: 'หัวใจ' })
  return { lang, med }
}

async function cardNames() {
  const list = await screen.findByRole('list', { name: 'รายการการ์ด' })
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('aria-label'))
    .toSorted()
}

async function order() {
  const list = await screen.findByRole('list', { name: 'รายการการ์ด' })
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('aria-label'))
}

beforeEach(async () => {
  clearToasts()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('card browser', () => {
  it('searches, filters by tag, deck and state, and clears the search', async () => {
    const user = userEvent.setup()
    await seed()
    renderAt('/app/browse')

    expect(await screen.findByText('พบ 4 การ์ด')).toBeInTheDocument()
    expect(await cardNames()).toEqual(['cat', 'dog', 'heart', 'แมว'])

    const search = screen.getByRole('searchbox', { name: 'ค้นหาการ์ด' })
    await user.type(search, 'หัวใจ')
    await waitFor(async () => expect(await cardNames()).toEqual(['heart']))

    await user.clear(search)
    const catRow = await screen.findByRole('listitem', { name: 'cat' })
    await user.click(within(catRow).getByRole('button', { name: 'ค้นหาแท็ก animal' }))
    expect(search).toHaveValue('tag:animal')
    await waitFor(async () => expect(await cardNames()).toEqual(['cat', 'dog', 'แมว']))

    await chooseOption(user, screen.getByLabelText('สำรับ'), 'Medicine')
    expect(await screen.findByText('ไม่พบการ์ดที่ตรงกับการค้นหา')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ล้างการค้นหา' }))
    expect(search).toHaveValue('')
    await waitFor(async () => expect(await cardNames()).toHaveLength(4))

    await chooseOption(user, screen.getByLabelText('สถานะ'), 'พักไว้')
    expect(await screen.findByText('ไม่พบการ์ดที่ตรงกับการค้นหา')).toBeInTheDocument()
  })

  it('sorts and flips the order', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'D' })
    await createNote({ deckId: deck.id, type: 'basic', front: 'first', back: 'x' }, 1000)
    await createNote({ deckId: deck.id, type: 'basic', front: 'second', back: 'x' }, 2000)
    renderAt('/app/browse')

    await waitFor(async () => expect(await order()).toEqual(['second', 'first']))
    await user.click(screen.getByRole('button', { name: /ลำดับการเรียง: มากไปน้อย/ }))
    await waitFor(async () => expect(await order()).toEqual(['first', 'second']))
  })

  it('suspends, unsuspends and moves the selected cards', async () => {
    const user = userEvent.setup()
    const { lang, med } = await seed()
    renderAt(`/app/browse?deck=${lang.id}`)

    await waitFor(async () => expect(await cardNames()).toEqual(['cat', 'dog', 'แมว']))
    await user.click(screen.getByRole('checkbox', { name: 'เลือกทั้งหมด' }))
    expect(screen.getByText('เลือก 3 จาก 3 การ์ด')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'พักการ์ด' }))
    expect(await screen.findByText('พักการ์ด 3 ใบแล้ว')).toBeInTheDocument()
    expect((await db.cards.toArray()).filter((card) => card.suspended)).toHaveLength(3)
    expect(await screen.findAllByText('พักไว้', { selector: 'li span' })).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'เลิกพัก' }))
    expect(await screen.findByText('เลิกพักการ์ด 3 ใบแล้ว')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ย้ายสำรับ' }))
    await chooseOption(
      user,
      screen.getByLabelText('ย้าย 2 โน้ต (รวม 3 การ์ด) ไปที่สำรับ'),
      'Medicine',
    )
    await user.click(screen.getByRole('button', { name: 'ย้าย' }))
    expect(await screen.findByText('ย้าย 2 โน้ตไปที่ "Medicine" แล้ว')).toBeInTheDocument()
    expect(await db.cards.where('deckId').equals(med.id).count()).toBe(4)
    expect(await db.notes.where('deckId').equals(lang.id).count()).toBe(0)
  })

  it('adds tags, deletes notes and undoes the delete', async () => {
    const user = userEvent.setup()
    await seed()
    renderAt('/app/browse')

    await user.click(await screen.findByRole('checkbox', { name: 'เลือกการ์ด heart' }))
    await user.click(screen.getByRole('button', { name: 'แท็ก' }))
    await user.type(screen.getByLabelText(/แท็กของ 1 โน้ต/), 'organ, core')
    await user.click(screen.getByRole('button', { name: 'เพิ่มแท็ก' }))
    expect(await screen.findByText('เพิ่มแท็กให้ 1 โน้ตแล้ว')).toBeInTheDocument()
    const heart = screen.getByRole('listitem', { name: 'heart' })
    expect(await within(heart).findByText('#organ')).toBeInTheDocument()
    expect(within(heart).getByText('#core')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'เลือกการ์ด cat' }))
    await user.click(screen.getByRole('button', { name: 'ลบ' }))
    expect(screen.getByText(/ลบ 2 โน้ต \(รวม 3 การ์ด\)\?/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ยืนยันลบ' }))
    expect(await screen.findByText('ลบ 2 โน้ตแล้ว')).toBeInTheDocument()
    await waitFor(async () => expect(await cardNames()).toEqual(['dog']))

    await user.click(screen.getByRole('button', { name: 'เลิกทำ' }))
    expect(await screen.findByText('กู้คืน 2 โน้ตแล้ว')).toBeInTheDocument()
    await waitFor(async () => expect(await cardNames()).toHaveLength(4))
  })

  it("opens a card's note in the deck page editor", async () => {
    const user = userEvent.setup()
    await seed()
    renderAt('/app/browse')

    await user.click(await screen.findByRole('link', { name: 'แก้ไข โน้ต แมว' }))
    const form = await screen.findByRole('form', { name: 'แก้ไขโน้ต' })
    expect(within(form).getByLabelText('ด้านหลัง')).toHaveTextContent('แมว')

    await user.click(within(form).getByRole('button', { name: 'ยกเลิก' }))
    expect(await screen.findByRole('form', { name: 'เพิ่มการ์ดใหม่' })).toBeInTheDocument()
  })

  it('shows an empty state when there are no cards', async () => {
    renderAt('/app/browse')
    expect(await screen.findByText('ยังไม่มีการ์ด')).toBeInTheDocument()
  })
})
