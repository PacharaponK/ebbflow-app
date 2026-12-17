import { expect, test } from './fixtures.ts'

test('add a sound, edit it again, and keep the play button in review', async ({
  page,
}) => {
  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('Audio')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
  await front.click()
  const picker = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'แทรกเสียง' }).first().click()
  await (
    await picker
  ).setFiles({
    name: 'hello.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('fixture'),
  })
  await expect(front.getByRole('button', { name: /เล่นเสียง/ })).toBeVisible()
  await page.getByRole('textbox', { name: 'ด้านหลัง' }).fill('hello')
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
  const deck = page.url()
  await page.reload()
  await page
    .getByRole('list', { name: 'รายการโน้ต' })
    .getByRole('button', { name: /แก้ไข/ })
    .first()
    .click()
  await expect(front.getByRole('button', { name: /เล่นเสียง/ })).toBeVisible()
  await page.goto(deck + '/review')
  await expect(page.getByRole('button', { name: 'เล่นเสียง' })).toBeEnabled()
})
