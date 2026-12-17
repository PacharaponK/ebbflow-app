import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { Toaster } from '@/components/Toaster'
import { db } from '@/db/db'
import { createDeck, createNote, listDecks } from '@/db/repositories'
import { ImportPage } from '@/features/import/ImportPage'
import { buildBackupPayload } from '@/lib/backup'
import { clearToasts } from '@/lib/toast'

function renderPage() {
  return render(
    <MemoryRouter>
      <ImportPage />
      <Toaster />
    </MemoryRouter>,
  )
}

async function backupOf(name: string, front: string): Promise<File> {
  await Promise.all(db.tables.map((table) => table.clear()))
  const deck = await createDeck({ name })
  await createNote({ deckId: deck.id, type: 'basic', front, back: '<p>back</p>' })
  const json = JSON.stringify(await buildBackupPayload())
  await Promise.all(db.tables.map((table) => table.clear()))
  return new File([json], 'ebbflow-backup.json', { type: 'application/json' })
}

const deckNames = async () => (await listDecks()).map((deck) => deck.name).toSorted()

beforeEach(async () => {
  clearToasts()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('restoring a backup on the import page', () => {
  it('merges a backup into the cards already here', async () => {
    const user = userEvent.setup()
    const file = await backupOf('จากไฟล์', '<p>front</p>')
    await createDeck({ name: 'ของเดิม' })
    renderPage()

    await user.upload(screen.getByLabelText('เลือกไฟล์สำรองเพื่อกู้คืน'), file)
    expect(await screen.findByText('ebbflow-backup.json')).toBeInTheDocument()
    expect(screen.getByText(/1 สำรับ · 1 โน้ต · 1 การ์ด/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'รวมกับข้อมูลเดิม' })).toBeChecked()

    await user.click(screen.getByRole('button', { name: 'กู้คืนข้อมูล' }))
    expect(await screen.findByText('กู้คืนข้อมูลแล้ว')).toBeInTheDocument()
    expect(screen.getByText('เพิ่ม 1 สำรับ · 1 การ์ด')).toBeInTheDocument()
    expect(await deckNames()).toEqual(['ของเดิม', 'จากไฟล์'])
  })

  it('asks before replacing everything, and can undo it', async () => {
    const user = userEvent.setup()
    const file = await backupOf('จากไฟล์', '<p>front</p>')
    await createDeck({ name: 'ของเดิม' })
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'ดาวน์โหลดไฟล์สำรอง' })).toBeEnabled(),
    )

    await user.upload(screen.getByLabelText('เลือกไฟล์สำรองเพื่อกู้คืน'), file)
    await user.click(await screen.findByRole('radio', { name: 'แทนที่ข้อมูลทั้งหมด' }))
    await user.click(screen.getByRole('button', { name: 'กู้คืนข้อมูล' }))

    const confirm = screen.getByRole('alertdialog', { name: 'ยืนยันแทนที่ข้อมูลทั้งหมด' })
    expect(confirm).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ยืนยันแทนที่' })).toHaveFocus()
    expect(await deckNames()).toEqual(['ของเดิม'])

    await user.click(screen.getByRole('button', { name: 'ยืนยันแทนที่' }))
    expect(await screen.findByText('แทนที่ด้วยข้อมูลจากไฟล์สำรองแล้ว')).toBeInTheDocument()
    expect(await deckNames()).toEqual(['จากไฟล์'])

    await user.click(screen.getByRole('button', { name: 'เลิกทำ' }))
    expect(await screen.findByText('ยกเลิกการกู้คืนแล้ว')).toBeInTheDocument()
    expect(await deckNames()).toEqual(['ของเดิม'])
  })

  it('explains when the file is not a backup', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.upload(
      screen.getByLabelText('เลือกไฟล์สำรองเพื่อกู้คืน'),
      new File(['hello'], 'notes.json', { type: 'application/json' }),
    )
    expect(await screen.findByText('ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลของ Ebbflow')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'กู้คืนข้อมูล' })).not.toBeInTheDocument()
  })
})
