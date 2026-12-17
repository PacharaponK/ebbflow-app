import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from '@/components/Toaster'
import { db, DEFAULT_CONFIG_ID } from '@/db/db'
import { createDeck, getDeck, readDeckConfig, saveDeckWeights } from '@/db/repositories'
import { DeckOptionsPage } from '@/features/decks/DeckOptionsPage'
import { clearToasts } from '@/lib/toast'
import { simulateHistory, TRUE_WEIGHTS } from '../support/simulate-history'

// jsdom has no workers: plan in the page instead.
vi.mock('@/scheduler/optimizer/reschedule', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/scheduler/optimizer/reschedule')>()
  const { createScheduler } = await import('@/scheduler/fsrs')
  return {
    ...actual,
    planRescheduleInWorker: async (
      ...[cards, logs, config]: Parameters<typeof actual.planRescheduleInWorker>
    ) => actual.planReschedule(cards, logs, await createScheduler(config)),
  }
})

const DAY = 86_400_000

const dueOf = async () =>
  Object.fromEntries((await db.cards.toArray()).map((card) => [card.id, card.due]))

function renderOptions(deckId: string) {
  return render(
    <MemoryRouter initialEntries={[`/app/decks/${deckId}/options`]}>
      <Routes>
        <Route path="/app/decks/:deckId/options" element={<DeckOptionsPage />} />
      </Routes>
      <Toaster />
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  clearToasts()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('FSRS optimiser section', () => {
  it('asks for more answers before it can train', async () => {
    const deck = await createDeck({ name: 'Few' })
    const { cards, logs } = await simulateHistory({
      deckId: deck.id,
      start: Date.now() - 20 * DAY,
      days: 10,
      totalCards: 20,
    })
    await db.cards.bulkAdd(cards)
    await db.reviewLogs.bulkAdd(logs)
    renderOptions(deck.id)

    const section = await screen.findByRole('region', {
      name: 'ปรับ FSRS ให้เข้ากับความจำของคุณ',
    })
    expect(within(section).getByText('ค่าตั้งต้นของ FSRS-7')).toBeInTheDocument()
    expect(await within(section).findByText(`${logs.length} ครั้ง`)).toBeInTheDocument()
    expect(within(section).getByText(/ต้องมีอย่างน้อย 1,000 ครั้ง/)).toBeInTheDocument()
    expect(
      within(section).getByRole('button', { name: 'คำนวณจากคำตอบของฉัน' }),
    ).toBeDisabled()
  })

  it('reschedules the cards under new weights, and undoes it', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Tuned' })
    const { cards, logs } = await simulateHistory({
      deckId: deck.id,
      start: Date.now() - 40 * DAY,
      days: 39,
      totalCards: 60,
    })
    await db.cards.bulkAdd(cards)
    await db.reviewLogs.bulkAdd(logs)
    await saveDeckWeights(deck.id, TRUE_WEIGHTS)
    renderOptions(deck.id)

    const section = await screen.findByRole('region', {
      name: 'ปรับ FSRS ให้เข้ากับความจำของคุณ',
    })
    expect(within(section).getByText('ค่าที่ปรับจากคำตอบของคุณ')).toBeInTheDocument()
    const block = await within(section).findByRole('region', { name: 'จัดตารางการ์ดใหม่' })
    await user.click(await within(block).findByRole('button', { name: 'ดูผลก่อนจัด' }))
    expect(await within(block).findByText('การ์ด 60 ใบจะได้วันทบทวนใหม่')).toBeInTheDocument()
    expect(
      within(block).getByText(/^ถึงกำหนดภายในวันนี้ \d+ ใบ \(ตอนนี้ \d+ ใบ\)$/),
    ).toBeInTheDocument()

    await user.click(within(block).getByRole('button', { name: 'จัดตารางใหม่' }))
    expect(await within(block).findByText('จัดตารางใหม่แล้ว 60 ใบ')).toBeInTheDocument()
    const original = Object.fromEntries(cards.map((card) => [card.id, card.due]))
    expect(await dueOf()).not.toEqual(original)

    await user.click(within(block).getByRole('button', { name: 'เลิกทำ' }))
    expect(await screen.findByText('เลิกทำแล้ว คืนวันทบทวนเดิม 60 ใบ')).toBeInTheDocument()
    expect(await dueOf()).toEqual(original)
  })
})

describe('saveDeckWeights', () => {
  it('gives the deck its own FSRS-6 settings, and goes back to the defaults', async () => {
    const deck = await createDeck({ name: 'Mine' })
    const saved = await saveDeckWeights(deck.id, TRUE_WEIGHTS)
    expect(saved).toMatchObject({ fsrsVersion: 'FSRS-6', weights: [...TRUE_WEIGHTS] })
    expect(saved.id).not.toBe(DEFAULT_CONFIG_ID)
    expect((await getDeck(deck.id))?.configId).toBe(saved.id)
    expect((await readDeckConfig(DEFAULT_CONFIG_ID)).weights).toBeNull()

    const reset = await saveDeckWeights(deck.id, null)
    expect(reset).toMatchObject({ id: saved.id, fsrsVersion: 'FSRS-7', weights: null })
    await expect(saveDeckWeights(deck.id, [1, 2, 3])).rejects.toThrow('ค่าที่คำนวณได้ไม่ถูกต้อง')
    await waitFor(async () => expect(await db.deckConfigs.count()).toBeGreaterThan(0))
  })
})
