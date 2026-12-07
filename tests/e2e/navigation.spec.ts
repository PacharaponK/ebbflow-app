import { expect, type Page, test } from '@playwright/test'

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
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Remember more.')

  await page.getByRole('banner').getByRole('link', { name: 'How FSRS works' }).click()
  await expect(page).toHaveURL('/how-fsrs-works')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('How FSRS works')
  await expect(page).toHaveTitle('How FSRS works · Ebbflow')
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('the app shell loads from the SPA fallback', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1, name: 'Decks' })).toBeVisible()
  await expect(page).toHaveTitle('Decks · Ebbflow')
  expect(errors).toEqual([])
})

test('the 404 page hydrates at any unknown URL', async ({ page }) => {
  const errors = collectErrors(page)
  const res = await page.goto('/some/deep/link')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page).toHaveURL('/')
  expect(errors.filter((e) => !e.includes('404'))).toEqual([])
})
