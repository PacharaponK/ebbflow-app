import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck } from '@/db/repositories'
import { DeckDetailPage } from '@/features/editor/DeckDetailPage'
import { fillRichText } from './rich-text'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/decks/:deckId" element={<DeckDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('writing maths in the editor', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('wraps the selection in maths and previews it while editing', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Maths' })
    renderAt(`/app/decks/${deck.id}`)

    const front = await screen.findByLabelText('ด้านหน้า')
    await fillRichText(user, front, 'x^2')
    await user.keyboard('{Control>}a{/Control}')
    const toolbar = within(screen.getAllByRole('toolbar', { name: 'จัดรูปแบบข้อความ' })[0]!)
    await user.click(toolbar.getByRole('button', { name: 'แทรกสมการ' }))
    await waitFor(() => expect(front).toHaveTextContent('\\(x^2\\)'))

    const preview = await screen.findByRole('region', { name: 'ตัวอย่างสมการ' })
    await waitFor(() => expect(preview.querySelector('.katex')).not.toBeNull())
  })
})
