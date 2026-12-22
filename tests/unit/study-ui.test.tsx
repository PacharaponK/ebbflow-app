import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { CardState } from '@/db/types'
import { ReviewPage } from '@/features/review/ReviewPage'
import { PracticePage } from '@/features/study/PracticePage'
import { loadExam } from '@/features/study/study-data'
import { learningDayStart, nextLearningDayStart } from '@/lib/time'
import { DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import { makeLog, makeReviewCard } from './fixtures'
import { chooseOption } from './select'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

it('shows the next learning day count without treating earlier reviews as this session', async () => {
  const deck = await createDeck({ name: 'Forecast' })
  const { cards } = await createNote({
    deckId: deck.id,
    type: 'basic',
    front: 'red',
    back: 'สีแดง',
  })
  const card = cards[0]!
  const now = Date.now()
  const due = nextLearningDayStart(learningDayStart(now, DEFAULT_ROLLOVER_HOUR))
  await db.cards.update(card.id, {
    state: CardState.Review,
    scheduleStatus: 'review',
    lastReview: now,
    due,
  })
  await db.reviewLogs.add(makeLog(card, now))
  render(
    <MemoryRouter initialEntries={[`/app/decks/${deck.id}/review`]}>
      <Routes>
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(await screen.findByText(/พรุ่งนี้ถึงกำหนดทบทวน 1 ใบ/)).toBeVisible()
  expect(screen.queryByText('สรุปรอบนี้')).not.toBeInTheDocument()
})

it('practises a tagged weak card, undoes and retries without writing to FSRS', async () => {
  const user = userEvent.setup()
  const deck = await createDeck({ name: 'Vocabulary' })
  for (const tag of ['work', 'food']) {
    const { cards } = await createNote({
      deckId: deck.id,
      type: 'basic',
      front: tag,
      back: 'answer',
      tags: [tag],
    })
    await db.cards.update(cards[0]!.id, { lapses: 2 })
  }
  await createNote({
    deckId: deck.id,
    type: 'basic',
    front: 'unseen',
    back: 'other',
    tags: ['food'],
  })
  const before = await db.cards.toArray()
  render(
    <MemoryRouter>
      <PracticePage />
    </MemoryRouter>,
  )
  await chooseOption(user, await screen.findByLabelText('เลือกการ์ด'), /^พลาดบ่อย/)
  await chooseOption(user, screen.getByLabelText('แท็ก'), 'food')
  await user.click(screen.getByRole('button', { name: 'เริ่มฝึก 1 ใบ' }))
  expect(screen.getByTestId('card-prompt')).toHaveTextContent('food')
  await user.keyboard(' 3')
  expect(screen.getByText('จำได้ 100%')).toBeVisible()
  await user.keyboard('{Control>}z{/Control}')
  await user.keyboard(' 1')
  expect(screen.getByText('จำได้ 0%')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'ฝึกซ้ำ 1 ใบที่พลาด' }))
  await user.keyboard(' 4')
  expect(screen.getByText('จำได้ 100%')).toBeVisible()
  expect(await db.cards.toArray()).toEqual(before)
  expect(await db.reviewLogs.count()).toBe(0)
})

it('finds at-risk cards with fallback settings and excludes unstudied cards', async () => {
  const user = userEvent.setup()
  const deck = await createDeck({ name: 'History' })
  const { cards } = await createNote({
    deckId: deck.id,
    type: 'basic',
    front: 'old',
    back: 'past',
  })
  const card = cards[0]!
  await db.cards.put(
    makeReviewCard(Date.now() - 90 * 86400000, {
      id: card.id,
      deckId: deck.id,
      noteId: card.noteId,
    }),
  )
  await createNote({ deckId: deck.id, type: 'basic', front: 'new', back: 'present' })
  await db.decks.update(deck.id, { configId: 'missing' })
  render(
    <MemoryRouter>
      <PracticePage />
    </MemoryRouter>,
  )
  await chooseOption(user, await screen.findByLabelText('เลือกการ์ด'), /^ใกล้ลืม/)
  await user.click(await screen.findByRole('button', { name: 'เริ่มฝึก 1 ใบ' }))
  expect(screen.getByTestId('card-prompt')).toHaveTextContent('old')
})

it('plans disjoint deck batches, counts a selected child only once and adjusts after a missed day', async () => {
  const ids = []
  for (const name of ['A', 'A::B', 'C', 'Excluded']) {
    const deck = await createDeck({ name })
    for (let i = 0; i < 3; i++)
      await createNote({ deckId: deck.id, type: 'basic', front: String(i), back: name })
    ids.push(deck.id)
  }
  const plan = { name: 'Test', date: '2026-12-24', decks: ids.slice(0, 3) }
  const first = await loadExam(plan, new Date(2026, 11, 21, 10).getTime())
  expect(first.total).toBe(9)
  expect(first.batches.map((b) => b.ready)).toEqual([2, 1])
  const next = await loadExam(plan, new Date(2026, 11, 22, 10).getTime())
  expect(next.batches.map((b) => b.ready)).toEqual([3, 2])
})
