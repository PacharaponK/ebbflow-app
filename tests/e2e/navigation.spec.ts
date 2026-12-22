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
    'แฟลชการ์ดที่ช่วยเลือกเวลาทวนให้คุณ',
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

for (const width of [320, 1440]) {
  test(`workspace pages keep the title and content aligned at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/app')
    await page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' }).click()
    await expect(page.getByTestId('card-prompt')).toBeVisible()
    const deck = new URL(page.url()).pathname.replace(/\/review$/, '')
    const heading = page.getByRole('main').getByRole('heading', { level: 1 })
    const measure = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      return heading.evaluate((el) => {
        const { x, y } = el.getBoundingClientRect()
        return {
          x,
          y,
          fontSize: getComputedStyle(el).fontSize,
          width: el.closest('section')!.getBoundingClientRect().width,
        }
      })
    }
    await page.goto('/app')
    const reference = await measure()
    for (const path of [
      '/app/browse',
      '/app/stats',
      '/app/import',
      '/app/starter-decks',
      '/app/decks/new',
      deck,
      deck + '/options',
      '/app/exam',
      '/app/practice',
    ]) {
      await page.goto(path)
      if (path === deck) await expect(heading).toHaveText('รู้จัก Ebbflow ใน 5 ใบ')
      if (path === '/app/practice')
        await expect(page.getByLabel('จำนวนการ์ดสูงสุด')).toBeVisible()
      await expect(heading).toBeVisible()
      expect(await measure(), path).toEqual(reference)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        path,
      ).toBe(true)
    }
    const chrome =
      width < 1024
        ? page.getByRole('banner')
        : page.getByRole('complementary', { name: 'เมนูหลัก' })
    await expect(chrome).toBeVisible()
    await page.getByRole('button', { name: 'เริ่มฝึก 5 ใบ' }).click()
    await expect(page.getByTestId('card-prompt')).toBeVisible()
    await expect(chrome).toBeHidden()
    await page.getByRole('button', { name: 'จบรอบ' }).click()
    await expect(chrome).toBeVisible()
    expect(await measure()).toEqual(reference)
  })
}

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

  test('the app opens dark and the website stays light', async ({ page }) => {
    const errors = collectErrors(page)
    const html = page.locator('html')

    await page.goto('/app')
    await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()
    await expect(html).toHaveClass(/\bdark\b/)

    await page.getByRole('button', { name: 'สว่าง' }).click()
    await expect(html).not.toHaveClass(/\bdark\b/)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()
    await expect(html).not.toHaveClass(/\bdark\b/)

    await page.getByRole('button', { name: 'มืด' }).click()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(html).not.toHaveClass(/\bdark\b/)
    expect(errors).toEqual([])
  })
})
