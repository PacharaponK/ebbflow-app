import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from '@/components/Toaster'
import { db, DEFAULT_CONFIG_ID } from '@/db/db'
import { createDeck, getDeck, readDeckConfig } from '@/db/repositories'
import { DeckOptionsPage } from '@/features/decks/DeckOptionsPage'
import { clearToasts } from '@/lib/toast'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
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

describe('deck options page', () => {
  it('saves settings for this deck only, then resets them', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Kanji' })
    const other = await createDeck({ name: 'Other' })
    renderAt(`/app/decks/${deck.id}/options`)

    const newPerDay = await screen.findByLabelText('การ์ดใหม่ต่อวัน')
    expect(newPerDay).toHaveValue(20)
    await user.clear(newPerDay)
    await user.type(newPerDay, '8')
    await user.click(screen.getByText('ขั้นตอนการเรียนขั้นสูง'))
    const learning = screen.getByLabelText('ขั้นตอนเมื่อเรียนการ์ดใหม่')
    await user.clear(learning)
    await user.type(learning, '5m 1h')
    const skip = screen.getByRole('checkbox', { name: /ให้ FSRS ข้ามขั้นตอนที่เหลือได้/ })
    expect(skip).toBeChecked()
    await user.click(skip)
    const shuffleReviews = screen.getByRole('checkbox', { name: 'สุ่มลำดับการ์ดทบทวน' })
    expect(shuffleReviews).not.toBeChecked()
    await user.click(shuffleReviews)
    const shuffleNew = screen.getByRole('checkbox', { name: 'สุ่มลำดับการ์ดใหม่' })
    expect(shuffleNew).not.toBeChecked()
    await user.click(shuffleNew)
    const audio = screen.getByLabelText('เล่นเสียงอัตโนมัติเมื่อทบทวน')
    expect(audio).toBeChecked()
    await user.click(audio)
    fireEvent.change(screen.getByLabelText('เป้าหมายการจำ: 90%'), {
      target: { value: '88' },
    })
    expect(screen.getByLabelText('เป้าหมายการจำ: 88%')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'บันทึก' }))

    expect(await screen.findByText('บันทึกการตั้งค่าแล้ว')).toBeInTheDocument()
    const saved = await getDeck(deck.id)
    expect(saved?.configId).not.toBe(DEFAULT_CONFIG_ID)
    const config = await readDeckConfig(saved!.configId)
    expect(config).toMatchObject({
      newPerDay: 8,
      learningSteps: ['5m', '1h'],
      desiredRetention: 0.88,
      autoplayAudio: false,
      allowModelOverride: false,
      reviewCardOrder: 'random',
      newCardOrder: 'random',
    })
    expect((await getDeck(other.id))?.configId).toBe(DEFAULT_CONFIG_ID)
    expect(await screen.findByText('สำรับนี้มีการตั้งค่าของตัวเอง')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'คืนค่าเริ่มต้น' }))
    expect(await screen.findByText('คืนค่าเริ่มต้นแล้ว')).toBeInTheDocument()
    // The form takes the reset values a moment after the message appears.
    await waitFor(() => expect(screen.getByLabelText('การ์ดใหม่ต่อวัน')).toHaveValue(20))
    expect(screen.getByRole('checkbox', { name: 'สุ่มลำดับการ์ดทบทวน' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'สุ่มลำดับการ์ดใหม่' })).not.toBeChecked()
    expect((await getDeck(deck.id))?.configId).toBe(DEFAULT_CONFIG_ID)
  })

  it('shows what is wrong instead of saving bad values', async () => {
    const user = userEvent.setup()
    const deck = await createDeck({ name: 'Kanji' })
    renderAt(`/app/decks/${deck.id}/options`)

    const advanced = await screen.findByText('ขั้นตอนการเรียนขั้นสูง')
    await user.click(advanced)
    const steps = await screen.findByLabelText('ขั้นตอนเมื่อลืม')
    await user.clear(steps)
    await user.type(steps, '10 minutes')
    await user.click(advanced)
    const reviews = screen.getByLabelText('ทบทวนสูงสุดต่อวัน')
    await user.clear(reviews)
    await user.click(screen.getByRole('button', { name: 'บันทึก' }))

    expect(steps).toBeVisible()
    expect(steps).toHaveAttribute('aria-invalid', 'true')
    expect(steps).toHaveAccessibleDescription(/เช่น 1m 10m/)
    expect(reviews).toHaveAttribute('aria-invalid', 'true')
    expect((await getDeck(deck.id))?.configId).toBe(DEFAULT_CONFIG_ID)
  })
})
