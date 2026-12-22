import { expect, test } from './fixtures.ts'

test.use({ viewport: { width: 320, height: 568 } })

test.beforeEach(async ({ page }) => {
  await page.goto('/app')
  await page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' }).click()
  await expect(page.getByTestId('card-prompt')).toBeVisible()
  await page.goto('/app')
})

test('a practice round can be undone and retried without changing the review queue', async ({
  page,
}) => {
  await page.getByRole('link', { name: 'ฝึกเพิ่มเติม' }).click()
  await page.getByLabel('จำนวนการ์ดสูงสุด').fill('1')
  await page.getByRole('button', { name: 'เริ่มฝึก 1 ใบ' }).click()
  const prompt = await page.getByTestId('card-prompt').innerText()
  await page.keyboard.press('Space')
  await page.keyboard.press('1')
  await expect(page.getByText('จำได้ 0%')).toBeVisible()
  await page.getByRole('button', { name: 'ฝึกซ้ำ 1 ใบที่พลาด' }).click()
  await expect(page.getByTestId('card-prompt')).toHaveText(prompt)
  await page.keyboard.press('Space')
  await page.keyboard.press('4')
  await expect(page.getByText('จำได้ 100%')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByTestId('card-prompt')).toHaveText(prompt)
  await page.goto('/app')
  await page.getByRole('link', { name: 'เริ่มทบทวน' }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuetext',
    'ตอบแล้ว 0 ครั้ง เหลือ 5 การ์ด',
  )
})

test('a saved exam plan limits only its own session and updates the recall forecast', async ({
  page,
}) => {
  await page.getByRole('link', { name: 'วางแผนสอบ' }).click()
  await page.getByLabel('ชื่อการสอบ').fill('JLPT N2')
  const date = new Date()
  date.setDate(date.getDate() + 10)
  await page.getByLabel('วันสอบ').fill(date.toISOString().slice(0, 10))
  await page.getByRole('checkbox', { name: /รู้จัก Ebbflow/ }).check()
  await page.getByRole('button', { name: 'บันทึกแผน' }).click()
  await expect(page.getByText('ใหม่ 1 ใบ · ทบทวน 0 ใบ')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'JLPT N2' })).toBeVisible()
  await page.getByRole('link', { name: 'เรียนตามแผน' }).click()
  await expect(page.getByTestId('card-prompt')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(page.getByRole('group', { name: 'ให้คะแนนความจำ' })).toBeVisible()
  await page.keyboard.press('4')
  await expect(page.getByText('จบชุดทบทวนตามแผนสอบ')).toBeVisible()
  await expect(page.getByText('จำได้ 100%')).toBeVisible()
  await page.getByRole('link', { name: 'ดูแผนสอบ' }).click()
  await expect(page.getByText('เคยเรียนแล้ว 1 จาก 5 ใบ')).toBeVisible()
  await expect(page.getByRole('figure', { name: 'โอกาสจำได้เฉลี่ย' })).toBeVisible()
  await expect(page.getByText('ไม่มีคิวตอนนี้')).toBeVisible()
  await page.goto('/app')
  await page.getByRole('link', { name: 'เริ่มทบทวน' }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuetext',
    'ตอบแล้ว 1 ครั้ง เหลือ 4 การ์ด',
  )
})

test('the review summary includes only this session and retries only its missed cards', async ({
  page,
}) => {
  await page.getByRole('link', { name: 'เริ่มทบทวน' }).click()
  await expect(page.getByTestId('card-prompt')).toBeVisible()
  await page.keyboard.press('Space')
  await page.keyboard.press('4')
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuetext',
    'ตอบแล้ว 1 ครั้ง เหลือ 4 การ์ด',
  )
  await page.reload()
  const missed = await page.getByTestId('card-prompt').innerText()
  for (const rating of ['1', '4', '4', '4', '4']) {
    await page.getByRole('button', { name: /^แสดงคำตอบ/ }).click()
    await page.keyboard.press(rating)
  }
  await expect(page.getByRole('region', { name: 'สรุปรอบนี้' })).toContainText(
    '4 ใบ · ตอบ 5 ครั้ง',
  )
  await page.getByRole('link', { name: 'ฝึกซ้ำ 1 ใบที่พลาด' }).click()
  await expect(page.getByTestId('card-prompt')).toHaveText(missed)
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuetext',
    'ตอบแล้ว 0 ครั้ง เหลือ 1 การ์ด',
  )
})

test('timed practice stops at the deadline without grading an open card', async ({
  page,
}) => {
  await page.clock.install()
  await page.getByRole('link', { name: 'ฝึกเพิ่มเติม' }).click()
  await page.getByRole('combobox', { name: 'เวลาฝึก' }).click()
  await page.getByRole('option', { name: '1 นาที', exact: true }).click()
  await page.getByRole('button', { name: 'เริ่มฝึก 5 ใบ' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await page.keyboard.press('Space')
  await page.clock.fastForward(61000)
  await expect(page.getByText('หมดเวลาฝึก')).toBeVisible()
  await expect(page.getByText('สรุปรอบนี้')).toHaveCount(0)
})
