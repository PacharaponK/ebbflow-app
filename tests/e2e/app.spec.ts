import { expect, type Page, test } from '@playwright/test'

// The core loop in a real browser: create a deck, add a formatted card, review it, and see
// the result survive a reload (it lives in IndexedDB). Each test gets a fresh browser
// context, so the database starts empty.

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

test('create a deck, add a rich-text card, review it and keep the result', async ({
  page,
}) => {
  const errors = collectErrors(page)

  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('ทดสอบ')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
  const deckUrl = page.url()

  // Type with real key presses: bold via the shortcut, a list via Markdown-style input.
  const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
  await front.click()
  await page.keyboard.type('What is ')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type('FSRS')
  await page.keyboard.press('ControlOrMeta+b')
  await page.keyboard.type('?')
  await expect(front.locator('strong')).toHaveText('FSRS')

  const back = page.getByRole('textbox', { name: 'ด้านหลัง' })
  await back.click()
  await page.keyboard.type('- a scheduler')
  await expect(back.locator('ul > li')).toHaveText('a scheduler')

  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
  await expect(front).toHaveText('')

  // The note survives a reload; the list shows it as plain text.
  await page.reload()
  const notes = page.getByRole('list', { name: 'รายการโน้ต' })
  await expect(notes.getByText('What is FSRS?')).toBeVisible()

  // Review shows the formatting and records the answer.
  await page.goto(`${deckUrl}/review`)
  const prompt = page.getByTestId('card-prompt')
  await expect(prompt.locator('strong')).toHaveText('FSRS')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('card-answer').locator('li')).toHaveText('a scheduler')
  await page.keyboard.press('4')
  await expect(page.getByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')).toBeVisible()

  // Rated Easy, the card is due on a later day, so it stays done after a reload.
  await page.reload()
  await expect(page.getByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')).toBeVisible()

  expect(errors).toEqual([])
})
