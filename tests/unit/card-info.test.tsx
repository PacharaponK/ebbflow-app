import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck, createNote, recordReview } from '@/db/repositories'
import { Rating } from '@/db/types'
import { BrowsePage } from '@/features/browse/BrowsePage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { getScheduler } from '@/scheduler/fsrs'

const DAY = 86_400_000

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/browse" element={<BrowsePage />} />
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('card info', () => {
  it('shows a card’s memory and every answer from the card browser', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Animals' })
    const start = Date.now() - 10 * DAY
    const { cards } = await createNote(
      { deckId: deck.id, type: 'basic', front: 'dog', back: 'หมา' },
      start,
    )
    const scheduler = await getScheduler(DEFAULT_DECK_CONFIG)
    let card = cards[0]!
    ;({ card } = await recordReview({
      card,
      rating: Rating.Good,
      scheduler,
      now: start,
      durationMs: 4000,
    }))
    await recordReview({
      card,
      rating: Rating.Again,
      scheduler,
      now: start + 2 * DAY,
      durationMs: 8000,
    })
    renderAt('/app/browse')

    await user.click(await screen.findByRole('button', { name: 'ข้อมูล การ์ด dog' }))
    const dialog = screen.getByRole('dialog', { name: 'ข้อมูลการ์ด' })
    const history = await within(dialog).findByRole('table', {
      name: 'ทุกครั้งที่ตอบการ์ดนี้ ล่าสุดก่อน',
    })
    const rows = within(history).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]!.textContent)).toEqual([
      'อีกครั้ง',
      'ดี',
    ])
    expect(within(rows[1]!).getAllByRole('cell')[1]).toHaveTextContent('ใหม่')
    expect(within(dialog).getByText('ตอบไปแล้ว').nextElementSibling).toHaveTextContent(
      '2 ครั้ง',
    )
    expect(within(dialog).getByText('เฉลี่ย 6 วินาที · รวม 12 วินาที')).toBeInTheDocument()
    expect(within(dialog).getByText('ความเสถียร (S)')).toBeInTheDocument()
    // Recall comes from the deck's scheduler, a moment later.
    const recall = within(dialog).getByText('โอกาสจำได้ (R)').nextElementSibling
    await waitFor(() => expect(recall).toHaveTextContent(/^\d+%$/))

    await user.click(within(dialog).getByRole('button', { name: 'ปิด' }))
    expect(dialog).not.toHaveAttribute('open')
  })

  it('opens from the review screen with I, and keeps the rating keys from rating', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Animals' })
    await createNote({ deckId: deck.id, type: 'basic', front: 'cat', back: 'แมว' })
    renderAt(`/app/decks/${deck.id}/review`)

    await screen.findByTestId('card-prompt')
    await user.keyboard(' ')
    await user.keyboard('i')
    const dialog = screen.getByRole('dialog', { name: 'ข้อมูลการ์ด' })
    expect(await within(dialog).findByText('ยังไม่เคยตอบการ์ดนี้')).toBeInTheDocument()
    expect(within(dialog).getByText(/การ์ดนี้ยังไม่เคยเรียน/)).toBeInTheDocument()

    await user.keyboard('3')
    expect(await db.reviewLogs.count()).toBe(0)

    await user.click(within(dialog).getByRole('button', { name: 'ปิด' }))
    await user.keyboard('3')
    await waitFor(async () => expect(await db.reviewLogs.count()).toBe(1))
  })
})
