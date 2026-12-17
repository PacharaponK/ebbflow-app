import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck } from '@/db/repositories'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/decks/:deckId" element={<DeckDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

/** The hint an empty editor shows, from TipTap's placeholder attribute. */
function hint(label: string) {
  return screen.getByLabelText(label).querySelector('p')?.getAttribute('data-placeholder')
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('editor help', () => {
  it('shows a toolbar tooltip with the shortcut and a tip on keyboard focus', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Help' })
    renderAt(`/app/decks/${deck.id}`)

    const toolbar = (await screen.findAllByRole('toolbar', { name: 'จัดรูปแบบข้อความ' }))[0]!
    within(toolbar).getByRole('button', { name: 'ตัวหนา' }).focus()
    await user.keyboard('{End}{ArrowLeft}{ArrowLeft}')
    const maths = within(toolbar).getByRole('button', { name: 'แทรกสมการ' })
    expect(maths).toHaveFocus()

    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent('แทรกสมการ')
    expect(tooltip).toHaveTextContent('Ctrl+Shift+M')
    expect(tooltip).toHaveTextContent('\\(x^2\\)')
    // The native title is gone, so the text is not read twice.
    expect(maths).not.toHaveAttribute('title')
  })

  it('shows one example at a time and fills empty fields with it', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Help' })
    renderAt(`/app/decks/${deck.id}`)

    // The type's description is always there; the examples wait behind a button.
    expect(await screen.findByText(/เห็นด้านหน้า แล้วนึกคำตอบ/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'ตัวอย่างโน้ต' })).not.toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: 'ดูตัวอย่าง' })
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const examples = screen.getByRole('region', { name: 'ตัวอย่างโน้ต' })
    expect(examples).toHaveTextContent('ephemeral')
    expect(examples).not.toHaveTextContent('อนุพันธ์')

    await user.click(within(examples).getByRole('button', { name: 'มีสมการ' }))
    expect(examples).toHaveTextContent('อนุพันธ์')
    expect(examples).not.toHaveTextContent('ephemeral')
    await user.click(within(examples).getByRole('button', { name: 'คำศัพท์' }))

    await user.click(within(examples).getByRole('button', { name: 'ใช้ตัวอย่างนี้' }))
    await waitFor(() =>
      expect(screen.getByLabelText('ด้านหน้า')).toHaveTextContent('ephemeral'),
    )
    expect(screen.getByLabelText('ด้านหลัง')).toHaveTextContent('อยู่ได้ไม่นาน')
    // Never overwrites what is already there.
    expect(within(examples).getByRole('button', { name: 'ใช้ตัวอย่างนี้' })).toBeDisabled()
    expect(screen.getByText(/ใช้ได้เมื่อช่องยังว่าง/)).toBeInTheDocument()

    // The maths help is its own panel, and only one panel is open at a time.
    await user.click(screen.getByRole('button', { name: 'วิธีเขียนสมการ' }))
    expect(screen.getByRole('region', { name: 'วิธีเขียนสมการ' })).toHaveTextContent(
      'เศษส่วน',
    )
    expect(screen.queryByRole('region', { name: 'ตัวอย่างโน้ต' })).not.toBeInTheDocument()
  })

  it('previews each card of the cloze examples', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Help' })
    renderAt(`/app/decks/${deck.id}`)

    await user.click(await screen.findByText('เติมคำ (1 การ์ดต่อช่อง)'))
    await user.click(screen.getByRole('button', { name: 'ดูตัวอย่าง' }))
    const examples = screen.getByRole('region', { name: 'ตัวอย่างโน้ต' })
    await user.click(within(examples).getByRole('button', { name: 'หลายการ์ด' }))
    const cards = within(examples).getByRole('list', { name: 'การ์ดที่จะได้' })
    expect(within(cards).getAllByRole('listitem')).toHaveLength(2)
    expect(within(cards).getByText('การ์ด 1')).toBeInTheDocument()
    expect(within(cards).getByText('การ์ด 2')).toBeInTheDocument()
    expect(cards).toHaveTextContent('[...] เป็นแหล่งผลิต ATP ของเซลล์')

    await user.click(within(examples).getByRole('button', { name: 'ซ่อน 1 คำ' }))
    await user.click(within(examples).getByRole('button', { name: 'ใช้ตัวอย่างนี้' }))
    await waitFor(() =>
      expect(screen.getByLabelText('ข้อความ')).toHaveTextContent(
        'เมืองหลวงของญี่ปุ่นคือ {{c1::โตเกียว}}',
      ),
    )
    expect(screen.getByRole('list', { name: 'ตัวอย่างการ์ด' })).toHaveTextContent('[...]')
  })

  it('changes the empty-field hints when the note type changes', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Help' })
    renderAt(`/app/decks/${deck.id}`)

    await screen.findByLabelText('ด้านหน้า')
    await waitFor(() => expect(hint('ด้านหน้า')).toBe('คำถาม หรือคำศัพท์'))

    await user.click(screen.getByText('เติมคำ (1 การ์ดต่อช่อง)'))
    await waitFor(() => expect(hint('ข้อความ')).toBe('เช่น เมืองหลวงของญี่ปุ่นคือโตเกียว'))
    expect(hint('ข้อมูลเพิ่มเติม (ไม่บังคับ)')).toBe('แสดงหลังเปิดดูคำตอบ')
  })
})
