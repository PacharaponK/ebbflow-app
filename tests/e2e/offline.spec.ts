import { expect, test } from './fixtures.ts'

// After one visit the service worker has saved the app, so it opens and works with the
// network off: the cards live on the device. The browser must also see it as installable.

test('the app can be installed and keeps working with the network off', async ({
  page,
  context,
}) => {
  await page.goto('/app')
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await expect
    .poll(() => page.evaluate('navigator.serviceWorker.controller !== null'))
    .toBe(true)

  const cdp = await context.newCDPSession(page)
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  expect(installabilityErrors).toEqual([])

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()

  // Every part of the app loads from the saved copy: a new deck, a card and a review.
  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('ไม่มีเน็ต')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
  const deckUrl = page.url()
  await page.goto('/app')
  await page.getByRole('link', { name: 'เพิ่มการ์ด' }).first().click()
  await page.getByRole('textbox', { name: 'ด้านหน้า' }).click()
  await page.keyboard.type('offline')
  await page.getByRole('textbox', { name: 'ด้านหลัง' }).click()
  await page.keyboard.type('ออฟไลน์')
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
  await page.goto(`${deckUrl}/review`)
  await expect(page.getByTestId('card-prompt')).toHaveText('offline')
  await page.keyboard.press('Space')
  await page.keyboard.press('4')
  await expect(page.getByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')).toBeVisible()

  await page.getByRole('link', { name: 'ฝึกเพิ่มเติม' }).click()
  await page.getByRole('button', { name: 'เริ่มฝึก 1 ใบ' }).click()
  await expect(page.getByTestId('card-prompt')).toHaveText('offline')
  await page.goto('/app/exam')
  await expect(page.getByRole('checkbox', { name: 'ไม่มีเน็ต' })).toBeVisible()

  // The public pages are saved too; anything else gets the offline page.
  await page.goto('/how-fsrs-works')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('FSRS')
  await page.goto('/somewhere-else')
  await expect(
    page.getByRole('heading', { level: 1, name: 'ไม่ได้เชื่อมต่ออินเทอร์เน็ต' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'เปิดแอป' }).click()
  await expect(page.getByRole('list', { name: 'รายการสำรับ' })).toContainText('ไม่มีเน็ต')
})
