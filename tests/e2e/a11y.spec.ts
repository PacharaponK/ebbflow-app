import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from './fixtures.ts'

// Automated WCAG 2.1 AA checks (plus axe best practices) on every page, in light and dark
// mode, on a desktop and on a phone. Automated checks catch only part of what matters; the
// keyboard and screen-reader behaviour is covered by the other tests.

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

async function expectNoViolations(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const found = violations.map(
    (v) => `${where}: ${v.id} — ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  )
  expect(found).toEqual([])
  // Nothing wider than the screen: no sideways scrolling, even on a 320px phone.
  const overflow = await page.evaluate<number>(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  )
  expect(overflow, `${where} scrolls sideways`).toBeLessThanOrEqual(0)
}

async function visitEveryPage(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoViolations(page, 'home')

  await page.goto('/how-fsrs-works')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoViolations(page, 'how-fsrs-works')

  await page.goto('/en')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoViolations(page, 'home (en)')

  await page.goto('/en/how-fsrs-works')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoViolations(page, 'how-fsrs-works (en)')

  await page.goto('/offline.html')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoViolations(page, 'offline page')

  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1, name: 'สำรับการ์ด' })).toBeVisible()
  await expectNoViolations(page, 'empty deck list')

  await page.goto('/app/starter-decks')
  const businessDeck = page.getByRole('listitem', {
    name: 'คำศัพท์ Business และการทำงาน',
  })
  await businessDeck.getByRole('button', { name: 'ดูตัวอย่างคำศัพท์' }).click()
  await expect(businessDeck.getByText('ตัวอย่าง 5 จาก 50 โน้ต')).toBeVisible()
  await page
    .getByRole('listitem', { name: /JLPT N5/ })
    .getByRole('button', { name: 'เพิ่มสำรับนี้' })
    .click()
  await expect(page.getByText('มีในสำรับแล้ว')).toBeVisible()
  await expectNoViolations(page, 'starter decks')

  await page.goto('/app/practice')
  await page.getByLabel('จำนวนการ์ดสูงสุด').fill('1')
  await expectNoViolations(page, 'custom study')
  await page.getByRole('button', { name: 'เริ่มฝึก 1 ใบ' }).click()
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
  await expectNoViolations(page, 'practice card')
  await page.keyboard.press('1')
  await expect(page.getByText('จำได้ 0%')).toBeVisible()
  await expectNoViolations(page, 'practice summary')

  await page.goto('/app/exam')
  await page.getByLabel('ชื่อการสอบ').fill('JLPT')
  await page.getByLabel('วันสอบ').fill('2039-07-01')
  await page.getByRole('checkbox', { name: /JLPT N5/ }).check()
  await expectNoViolations(page, 'exam plan form')
  await page.getByRole('button', { name: 'บันทึกแผน' }).click()
  await expect(page.getByText('แผนวันนี้')).toBeVisible()
  await expectNoViolations(page, 'exam plan')

  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('แม่::ลูก')
  await expectNoViolations(page, 'new deck')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
  await expectNoViolations(page, 'child deck')

  await page.goto('/app')
  await expect(page.getByRole('list', { name: 'รายการสำรับ' })).toBeVisible()
  await expectNoViolations(page, 'deck list')

  await page.getByRole('link', { name: 'เพิ่มการ์ด' }).first().click()
  await expect(page.getByRole('textbox', { name: 'ด้านหน้า' })).toBeVisible()
  const deckUrl = page.url().split('?')[0]!
  await page.getByText('เติมคำ (1 การ์ดต่อช่อง)').click()
  await page.getByRole('textbox', { name: 'ข้อความ' }).click()
  await page.keyboard.type('สูตร \\(E=mc^2\\) และ {{c1::คำตอบ}}')
  await expectNoViolations(page, 'editor')

  await page.goto(`${deckUrl}/options`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoViolations(page, 'deck options')

  await page.goto('/app/browse')
  await expect(page.getByText(/พบ \d+ การ์ด/)).toBeVisible()
  await page
    .getByRole('list', { name: 'รายการการ์ด' })
    .getByRole('checkbox')
    .first()
    .check()
  await expectNoViolations(page, 'card browser')
  await page
    .getByRole('button', { name: /^ข้อมูล การ์ด/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'ข้อมูลการ์ด' })).toBeVisible()
  await expectNoViolations(page, 'card info')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.goto('/app/import')
  await page.getByLabel('เลือกไฟล์ .apkg').setInputFiles('tests/e2e/fixtures/japanese.apkg')
  await expect(page.getByRole('button', { name: 'นำเข้า 3 โน้ต' })).toBeVisible()
  await page.getByLabel('เลือกไฟล์ CSV').setInputFiles({
    name: 'words.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('ด้านหน้า,ด้านหลัง\nhello,สวัสดี\nthank you,ขอบคุณ\n'),
  })
  await expect(page.getByRole('button', { name: /^นำเข้า 2 โน้ต$/ })).toBeVisible()
  await expectNoViolations(page, 'import page')

  await page.goto(`${deckUrl}/review`)
  await expect(page.getByTestId('card-prompt')).toBeVisible()
  await expectNoViolations(page, 'review question')
  await page.getByRole('button', { name: /^แสดงคำตอบ/ }).click()
  await expect(page.getByRole('group', { name: 'ให้คะแนนความจำ' })).toBeVisible()
  await expectNoViolations(page, 'review answer')
  await page.getByRole('button', { name: /^ดี/ }).click()
  await expect(page.getByRole('group', { name: 'ให้คะแนนความจำ' })).toBeHidden()

  await page.goto('/app/stats')
  const memory = page.getByRole('region', { name: 'ความจำของการ์ด' })
  await expect(memory).toBeVisible()
  await memory.getByText('ดูเป็นตาราง').first().click()
  await expectNoViolations(page, 'statistics')
}

// Pages fade sections in as they scroll into view; with reduced motion they appear at once,
// so the contrast check sees the finished page.
test.use({ reducedMotion: 'reduce' })

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility in ${colorScheme} mode`, () => {
    test.use({ colorScheme })

    test('every page passes the automated checks on a computer', async ({ page }) => {
      test.slow()
      await visitEveryPage(page)
    })
  })

  test.describe(`accessibility in ${colorScheme} mode on a phone`, () => {
    // A small phone (iPhone SE size) with a touch screen.
    test.use({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true,
      colorScheme,
    })

    test('every page passes the automated checks on a phone', async ({ page }) => {
      test.slow()
      await visitEveryPage(page)
    })
  })
}
