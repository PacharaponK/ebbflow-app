import { expect, type Page, test } from './fixtures.ts'

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

test('switches public marketing pages between Thai and English with clean hydration', async ({
  page,
}) => {
  const errors = collectErrors(page)

  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'แฟลชการ์ดที่ช่วยเลือกเวลาทวนให้คุณ',
  )

  await page.getByRole('banner').getByRole('link', { name: 'EN' }).click()
  await expect(page).toHaveURL('/en')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Flashcards that plan your next review',
  )

  await page.getByRole('banner').getByRole('link', { name: 'How FSRS works' }).click()
  await expect(page).toHaveURL('/en/how-fsrs-works')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('How FSRS works')

  await page.getByRole('banner').getByRole('link', { name: 'ไทย' }).click()
  await expect(page).toHaveURL('/how-fsrs-works')
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('การทำงานของ FSRS')

  expect(errors).toEqual([])
})

test('entering the app from /en opens it in English and persists across reload', async ({
  page,
}) => {
  const errors = collectErrors(page)

  await page.goto('/en')
  await page.getByRole('banner').getByRole('link', { name: 'Open app' }).click()
  await expect(page).toHaveURL('/app')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible()

  expect(errors).toEqual([])
})

test('switches language live inside the app across decks, starter decks, review, browse, stats, and import', async ({
  page,
}) => {
  const errors = collectErrors(page)

  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()

  // Switch to English in the desktop app utility bar
  await page
    .getByRole('group', { name: 'ภาษา' })
    .getByRole('button', { name: 'EN' })
    .click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible()

  // Starter decks are translated in English, including the 5-card tutorial deck
  await page.goto('/app/starter-decks')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Starter decks' }),
  ).toBeVisible()
  const tutorialItem = page.getByRole('listitem', { name: /Meet Ebbflow in 5 Cards/ })
  await expect(tutorialItem).toBeVisible()
  await tutorialItem.getByRole('button', { name: 'Add & start review' }).click()

  // Review flow in English
  await expect(page).toHaveURL(/\/app\/decks\/[^/]+\/review$/)
  await expect(page.getByRole('button', { name: /^Show answer/ })).toBeVisible()
  await page.getByRole('button', { name: /^Show answer/ }).click()
  await expect(page.getByRole('group', { name: 'Rate your recall' })).toBeVisible()
  await page.getByRole('button', { name: /^Good/ }).click()

  // Browse, Stats, and Import screens in English
  await page.goto('/app/browse')
  await expect(page.getByRole('heading', { level: 1, name: 'All cards' })).toBeVisible()
  await expect(page.getByText(/5 cards/)).toBeVisible()

  await page.goto('/app/stats')
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Card memory' })).toBeVisible()

  await page.goto('/app/import')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Import & Backup' }),
  ).toBeVisible()

  // Switch back to Thai
  await page
    .getByRole('group', { name: 'Language' })
    .getByRole('button', { name: 'ไทย' })
    .click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
  await expect(
    page.getByRole('heading', { level: 1, name: 'นำเข้าและสำรองข้อมูล' }),
  ).toBeVisible()

  expect(errors).toEqual([])
})
