import { expect, type Page, test } from './fixtures.ts'

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

test('home hydrates cleanly and links to the guide client-side', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'แฟลชการ์ดจัดตารางความจำด้วย FSRS',
  )

  await page.getByRole('banner').getByRole('link', { name: 'การทำงานของ FSRS' }).click()
  await expect(page).toHaveURL('/how-fsrs-works')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('การทำงานของ FSRS')
  await expect(page).toHaveTitle('การทำงานของ FSRS · Ebbflow')
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('the prerendered deck list hydrates cleanly', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()
  await expect(page).toHaveTitle('สำรับการ์ด · Ebbflow')
  expect(errors).toEqual([])
})

test('the 404 page hydrates at any unknown URL', async ({ page }) => {
  const errors = collectErrors(page)
  const res = await page.goto('/some/deep/link')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'ไม่พบหน้านี้' })).toBeVisible()
  await page.getByRole('link', { name: 'กลับหน้าหลัก' }).click()
  await expect(page).toHaveURL('/')
  expect(errors.filter((e) => !e.includes('404'))).toEqual([])
})

test.describe('with the system set to dark mode', () => {
  test.use({ colorScheme: 'dark' })

  test('the app and the website follow the system, and share one choice', async ({
    page,
  }) => {
    const errors = collectErrors(page)
    const html = page.locator('html')

    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(html).toHaveClass(/\bdark\b/)

    await page.goto('/app')
    await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()
    await expect(html).toHaveClass(/\bdark\b/)

    await page.getByRole('button', { name: 'สว่าง' }).click()
    await expect(html).not.toHaveClass(/\bdark\b/)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()
    await expect(html).not.toHaveClass(/\bdark\b/)

    // The website keeps the choice made in the app.
    await page.goto('/how-fsrs-works')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(html).not.toHaveClass(/\bdark\b/)
    expect(errors).toEqual([])
  })
})

test('the website has its own theme switch, in the menu on a phone', async ({ page }) => {
  const errors = collectErrors(page)
  const html = page.locator('html')

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // ตามระบบ → สว่าง → มืด
  await page.getByRole('button', { name: /^ธีม: ตามระบบ/ }).click()
  await page.getByRole('button', { name: /^ธีม: สว่าง/ }).click()
  await expect(html).toHaveClass(/\bdark\b/)
  await page.reload()
  await expect(html).toHaveClass(/\bdark\b/)

  await page.setViewportSize({ width: 375, height: 800 })
  await expect(page.getByRole('button', { name: /^ธีม:/ })).toBeHidden()
  await page.getByRole('button', { name: /เมนู/ }).click()
  await page
    .getByRole('navigation', { name: 'เมนูหลักบนมือถือ' })
    .getByRole('button', { name: 'สว่าง' })
    .click()
  await expect(html).not.toHaveClass(/\bdark\b/)
  expect(errors).toEqual([])
})
