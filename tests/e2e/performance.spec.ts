/// <reference lib="dom" />
import { writeFile } from 'node:fs/promises'
import { chromium, expect, type Locator, type Page, test } from './fixtures.ts'

// Speed with a large collection: 10,000 cards and about 104,000 answers over a year, loaded
// through the restore screen of the production build. The app records its own timings
// (src/lib/perf.ts); this test reads them.
//
// The plan's budgets (IMPLEMENTATION_PLAN.md, Phase 6): building the review queue under
// 100 ms and answering a card under 50 ms. Loading each page also has a budget, about
// three times what it takes on a 4-core test machine, to catch a page becoming many times
// slower without failing on a slow day.

// The large collection is browser code that this Node project does not type-check:
// Playwright compiles it when the test runs (see optimizer.spec.ts).
const SUPPORT: string = '../support/large-collection.ts'
type Support = {
  LARGE_PARENT_ID: string
  LARGE_PARENT_NAME: string
  largeBackup: (options: { cards: number }) => Promise<unknown>
}

const CARDS = 10_000
const ANSWERS = 20

const BUDGET_MS = {
  queue: 100,
  answer: 50,
  'decks-load': 1500,
  'review-load': 1000,
  'browse-load': 1000,
  'stats-load': 5000,
  'stats-compute': 600,
}

/** Every `ebbflow:<name>` timing the app recorded since the page loaded, in ms. */
async function timings(page: Page, name: string): Promise<number[]> {
  return page.evaluate(
    (entry) => performance.getEntriesByName(entry).map((item) => item.duration),
    `ebbflow:${name}`,
  )
}

const median = (values: readonly number[]) => {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN
}

const round = (ms: number) => Math.round(ms * 10) / 10

const cardPrompt = (page: Page) => page.getByTestId('card-prompt')

test(`stays fast with ${CARDS.toLocaleString('en')} cards`, async ({
  browserName,
}, testInfo) => {
  test.skip(browserName !== 'chromium', 'it opens its own Chromium profile')
  test.setTimeout(300_000)
  // A profile on disk, like a person's browser. Test pages otherwise keep their storage in
  // memory, where reading 100,000 answers takes several times as long.
  const context = await chromium.launchPersistentContext(testInfo.outputPath('profile'), {
    baseURL: testInfo.project.use.baseURL,
  })
  const page = context.pages()[0] ?? (await context.newPage())
  const report: Record<string, number> = {}
  const { LARGE_PARENT_ID, LARGE_PARENT_NAME, largeBackup } = (await import(
    SUPPORT
  )) as Support
  const backup = testInfo.outputPath('large.json')
  await writeFile(backup, JSON.stringify(await largeBackup({ cards: CARDS })))

  /**
   * Opens the page twice and keeps the second visit's timings: the first one also pays
   * for loading the page's code and, after the restore, the browser tidying its storage.
   */
  async function visit(path: string, ready: (page: Page) => Locator, names: string[]) {
    for (const visitNumber of [1, 2]) {
      const started = Date.now()
      await page.goto(path)
      await expect(ready(page)).toBeVisible({ timeout: 60_000 })
      if (visitNumber === 1) continue
      report[`${path} shown`] = Date.now() - started
      for (const name of names) {
        await expect.poll(() => timings(page, name)).not.toEqual([])
        report[name] = round(median(await timings(page, name)))
      }
    }
  }

  await test.step('restore the backup', async () => {
    await page.goto('/app/import')
    await page.getByLabel('เลือกไฟล์สำรองเพื่อกู้คืน').setInputFiles(backup)
    const started = Date.now()
    await page.getByRole('button', { name: 'กู้คืนข้อมูล' }).click()
    await expect(page.getByText('กู้คืนข้อมูลแล้ว')).toBeVisible({ timeout: 120_000 })
    report.restore = Date.now() - started
  })

  await test.step('deck list', () =>
    visit('/app', (p) => p.getByRole('link', { name: LARGE_PARENT_NAME }).first(), [
      'decks-load',
    ]))

  await test.step('stats', () =>
    visit('/app/stats', (p) => p.getByRole('heading', { name: 'ความจำของการ์ด' }), [
      'stats-load',
      'stats-compute',
    ]))

  await test.step('card browser and search', async () => {
    await visit('/app/browse', (p) => p.getByText(`พบ ${CARDS} การ์ด`), ['browse-load'])
    const started = Date.now()
    await page.getByRole('searchbox').fill('คำที่ 4242')
    await expect(page.getByText('พบ 1 การ์ด')).toBeVisible()
    report.search = Date.now() - started
  })

  await test.step(`review ${ANSWERS} cards`, async () => {
    const path = `/app/decks/${LARGE_PARENT_ID}/review`
    await visit(path, cardPrompt, ['review-load'])
    const rating = page.getByRole('group', { name: 'ให้คะแนนความจำ' })
    for (let i = 0; i < ANSWERS; i++) {
      await page.keyboard.press('Space')
      await expect(rating).toBeVisible()
      await page.keyboard.press(i % 5 === 0 ? '1' : '3')
      await expect(rating).toBeHidden()
    }
    await expect.poll(async () => (await timings(page, 'answer')).length).toBe(ANSWERS)
    const answers = await timings(page, 'answer')
    report.answer = round(median(answers))
    report['answer slowest'] = round(Math.max(...answers))
    report['answer-save'] = round(median(await timings(page, 'answer-save')))
    // Every queue built in the session: the first and one after each answer.
    const queues = await timings(page, 'queue')
    report.queue = round(median(queues))
    report['queue slowest'] = round(Math.max(...queues))
  })

  await context.close()
  console.log(`Timings in ms with ${CARDS} cards:`, report)
  await testInfo.attach('timings.json', {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json',
  })
  for (const [name, budget] of Object.entries(BUDGET_MS)) {
    expect.soft(report[name], `${name} (ms)`).toBeLessThan(budget)
  }
})
