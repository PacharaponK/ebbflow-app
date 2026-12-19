import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck, createNote, saveDeckOptions } from '@/db/repositories'
import { ReviewPage } from '@/features/review/ReviewPage'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'

function renderReview(deckId: string) {
  return render(
    <MemoryRouter initialEntries={[`/app/decks/${deckId}/review`]}>
      <Routes>
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('review shuffle toggle', () => {
  it('follows deck card-order options and keeps a flipped card on screen when toggled', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Vocab' })
    for (let i = 1; i <= 8; i++) {
      await createNote(
        {
          deckId: deck.id,
          type: 'basic',
          front: `Word ${i}`,
          back: `Meaning ${i}`,
        },
        1000 + i * 100,
      )
    }

    renderReview(deck.id)
    expect(await screen.findByText('Word 1')).toBeInTheDocument()

    const shuffleButton = screen.getByRole('button', { name: 'สุ่มคิว' })
    expect(shuffleButton).toHaveAttribute('aria-pressed', 'false')

    // Flip Word 1 first, then toggle shuffle: Word 1 stays pinned so it can be rated cleanly.
    await user.click(screen.getByRole('button', { name: /แสดงคำตอบ/ }))
    expect(screen.getByText('Meaning 1')).toBeInTheDocument()

    await user.click(shuffleButton)
    expect(shuffleButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Meaning 1')).toBeInTheDocument()

    // Rating Word 1 advances to the shuffled queue, and Undo still brings Word 1 back.
    await user.click(screen.getByRole('button', { name: /^ดี/ }))
    await waitFor(() => expect(screen.queryByText('Meaning 1')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'เลิกทำ' }))
    expect(await screen.findByText('Word 1')).toBeInTheDocument()
  })

  it('initializes shuffle as active when enabled in deck options', async () => {
    const deck = await createDeck({ name: 'Big Deck' })
    await saveDeckOptions(deck.id, {
      ...DEFAULT_DECK_CONFIG,
      reviewCardOrder: 'random',
      newCardOrder: 'sequential',
    })
    await createNote({
      deckId: deck.id,
      type: 'basic',
      front: 'Prompt',
      back: 'Answer',
    })

    renderReview(deck.id)
    expect(await screen.findByText('Prompt')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'สุ่มคิว' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
