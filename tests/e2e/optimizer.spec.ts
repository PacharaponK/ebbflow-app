import { writeFile } from 'node:fs/promises'
import { expect, test } from './fixtures.ts'

// The simulated learner uses the app's scheduler, which is browser code that this Node
// project does not type-check: Playwright compiles it when the test runs.
const SUPPORT: string = '../support/simulated-backup.ts'
type Support = {
  SIMULATED_DECK_ID: string
  simulatedBackup: (options?: { seed?: number }) => Promise<unknown>
}

// Phase 4's exit check: on a learner whose memory differs from FSRS's defaults, the weights
// trained in the browser (fsrs-browser, WebAssembly on several threads) predict the answers
// better than the defaults. Then the deck switches to them and its cards are rescheduled,
// and the reschedule can be undone.

test('trains FSRS on the answers, beats the defaults, applies and reschedules', async ({
  page,
}, testInfo) => {
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  const { SIMULATED_DECK_ID, simulatedBackup } = (await import(SUPPORT)) as Support
  const backup = testInfo.outputPath('simulated.json')
  await writeFile(backup, JSON.stringify(await simulatedBackup({ seed: 5 })))

  await page.goto('/app/import')
  await page.getByLabel('เลือกไฟล์สำรองเพื่อกู้คืน').setInputFiles(backup)
  await page.getByRole('button', { name: 'กู้คืนข้อมูล' }).click()
  await expect(page.getByText('กู้คืนข้อมูลแล้ว')).toBeVisible()

  await page.goto(`/app/decks/${SIMULATED_DECK_ID}/options`)
  // Training needs shared memory, which the server's headers allow on /app.
  expect(await page.evaluate('crossOriginIsolated')).toBe(true)
  await page.getByText('ขั้นสูง · ปรับ FSRS และจัดตารางใหม่').click()
  const section = page.getByRole('region', { name: 'ปรับ FSRS ให้เข้ากับความจำของคุณ' })
  await expect(section.getByText('ค่าตั้งต้นของ FSRS-7')).toBeVisible()
  await section.getByRole('button', { name: 'คำนวณจากคำตอบของฉัน' }).click()

  const scores = section.getByRole('table', { name: /ความแม่นในการทำนาย/ })
  await expect(scores).toBeVisible({ timeout: 60_000 })
  const score = async (row: string) =>
    Number.parseFloat(
      (await scores.getByRole('row', { name: row }).getByRole('cell').textContent()) ??
        '',
    )
  const current = await score('ค่าที่ใช้อยู่')
  const trained = await score('ค่าใหม่')
  expect(trained).toBeGreaterThan(current)
  await expect(section.getByText('ค่าใหม่ทำนายความจำของคุณได้แม่นกว่า')).toBeVisible()

  await section.getByRole('button', { name: 'ใช้ค่าใหม่' }).click()
  await expect(section.getByText('ค่าที่ปรับจากคำตอบของคุณ')).toBeVisible()

  const block = section.getByRole('region', { name: 'จัดตารางการ์ดใหม่' })
  await block.getByRole('button', { name: 'ดูผลก่อนจัด' }).click()
  await expect(block.getByText(/^การ์ด \d+ ใบจะได้วันทบทวนใหม่$/)).toBeVisible()
  await block.getByRole('button', { name: 'จัดตารางใหม่' }).click()
  await expect(block.getByText(/^จัดตารางใหม่แล้ว \d+ ใบ$/)).toBeVisible()
  await block.getByRole('button', { name: 'เลิกทำ' }).click()
  await expect(page.getByText(/^เลิกทำแล้ว คืนวันทบทวนเดิม \d+ ใบ$/)).toBeVisible()

  // Back to the defaults, as it started.
  await section.getByRole('button', { name: 'กลับไปใช้ค่าตั้งต้น' }).click()
  await expect(section.getByText('ค่าตั้งต้นของ FSRS-7')).toBeVisible()
  expect(errors).toEqual([])
})
