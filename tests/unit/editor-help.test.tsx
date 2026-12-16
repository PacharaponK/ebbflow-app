import { render, screen, waitFor } from '@testing-library/react'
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
