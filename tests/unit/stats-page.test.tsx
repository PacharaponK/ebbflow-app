import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck } from '@/db/repositories'
import { Rating } from '@/db/types'
import { StatsPage } from '@/features/stats/StatsPage'
import { loadStatsData } from '@/features/stats/stats-data'
import { makeLog, makeReviewCard } from './fixtures'
import { chooseOption } from './select'

const HOUR = 3_600_000

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/stats" element={<StatsPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('stats page', () => {
  it('sums the answers of every deck, or of one deck', async () => {
    const user = userEvent.setup()
    const kanji = await createDeck({ name: 'Kanji' })
    const verbs = await createDeck({ name: 'Verbs' })
    const now = Date.now()
    const a = makeReviewCard(now + 24 * HOUR, { deckId: kanji.id })
    const b = makeReviewCard(now + 48 * HOUR, { deckId: verbs.id })
    await db.cards.bulkAdd([a, b])
    // Answered just now, so they count today whatever the hour.
    await db.reviewLogs.bulkAdd([
      makeLog(a, now - 1000, Rating.Good),
      makeLog(a, now - 2000, Rating.Again),
      makeLog(b, now - 3000, Rating.Good),
    ])
    renderAt('/app/stats')

    const overview = await screen.findByRole('region', { name: 'ภาพรวม' })
    expect(within(overview).getByText('การ์ดทั้งหมด', { exact: false })).toHaveTextContent(
      'การ์ดทั้งหมด 2 ใบ',
    )
    expect(within(overview).getAllByText('3 ครั้ง').length).toBeGreaterThan(0)

    // Each chart can be read as a table: reviews, calendar, forecast and three on memory.
    await waitFor(() => expect(screen.getAllByText('ดูเป็นตาราง')).toHaveLength(6))
    expect(screen.getByRole('region', { name: 'ความจำของการ์ด' })).toBeInTheDocument()

    await chooseOption(user, screen.getByLabelText('สำรับ'), 'Kanji')
    expect(await within(overview).findByText(/การ์ดทั้งหมด 1 ใบ/)).toBeInTheDocument()
    expect(within(overview).getAllByText('2 ครั้ง').length).toBeGreaterThan(0)
  })

  it('offers a next step instead of empty charts before the first card', async () => {
    renderAt('/app/stats')
    expect(
      await screen.findByRole('link', { name: 'ไปที่สำรับเพื่อเพิ่มการ์ด' }),
    ).toHaveAttribute('href', '/app')
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()
    expect(document.getElementById('stats-activity')).toBeNull()
  })

  it('says so when nothing has been answered yet', async () => {
    const deck = await createDeck({ name: 'New' })
    await db.cards.put(makeReviewCard(Date.now() + 24 * HOUR, { deckId: deck.id }))
    renderAt('/app/stats')
    const overview = await screen.findByRole('region', { name: 'ภาพรวม' })
    expect(within(overview).getByText('ยังไม่ได้ทบทวน')).toBeInTheDocument()
    expect(within(overview).getByText('ยังไม่มีการ์ดที่ถึงรอบทบทวน')).toBeInTheDocument()
  })
})

describe('reading the statistics', () => {
  it('leaves out answers before the longest period shown', async () => {
    const deck = await createDeck({ name: 'Old' })
    const now = Date.now()
    const card = makeReviewCard(now + 24 * HOUR, { deckId: deck.id })
    await db.cards.put(card)
    await db.reviewLogs.bulkPut([
      makeLog(card, now - 1000),
      makeLog(card, now - 300 * 24 * HOUR),
      makeLog(card, now - 800 * 24 * HOUR),
    ])
    const recent = await loadStatsData(null, now - 366 * 24 * HOUR)
    expect(recent.logs.map((log) => log.reviewedAt).toSorted()).toEqual([
      now - 300 * 24 * HOUR,
      now - 1000,
    ])
    const older = await loadStatsData(null, now - 100 * 24 * HOUR)
    expect(older.logs.map((log) => log.reviewedAt)).toEqual([now - 1000])
  })
})
