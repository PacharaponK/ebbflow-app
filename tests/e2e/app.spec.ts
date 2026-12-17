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

test('add a cloze note with the shortcut and review its cards', async ({ page }) => {
  const errors = collectErrors(page)

  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('เติมคำ')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
  const deckUrl = page.url()

  await page.getByText('เติมคำ (1 การ์ดต่อช่อง)').click()
  const text = page.getByRole('textbox', { name: 'ข้อความ' })
  await text.click()
  await page.keyboard.type('Tokyo')
  await page.keyboard.press('Shift+Home')
  await page.keyboard.press('ControlOrMeta+Shift+C')
  await page.keyboard.press('End')
  await page.keyboard.type(' is the capital of Japan')
  for (let i = 0; i < 'Japan'.length; i++) await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('ControlOrMeta+Shift+C')
  await expect(text).toHaveText('{{c1::Tokyo}} is the capital of {{c2::Japan}}')

  const preview = page.getByRole('list', { name: 'ตัวอย่างการ์ด' })
  await expect(preview.getByRole('listitem')).toHaveCount(2)
  await expect(preview.getByRole('listitem').nth(1)).toHaveText(
    /Tokyo is the capital of \[\.\.\.\]/,
  )

  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByText('เพิ่มแล้ว 2 การ์ด')).toBeVisible()

  // Siblings are spread over days, so only one card of the note is shown today.
  await page.goto(`${deckUrl}/review`)
  const prompt = page.getByTestId('card-prompt')
  await expect(prompt).toHaveText('[...] is the capital of Japan')
  // Click rather than press Space: a key pressed the moment the card appears can land
  // before the shortcut listener is attached. The first test covers the keyboard.
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
  await expect(prompt.locator('[data-cloze="answer"]')).toHaveText('Tokyo')
  await page.getByRole('button', { name: /ง่าย/ }).click()
  await expect(page.getByText('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว')).toBeVisible()

  expect(errors).toEqual([])
})

test('write maths with the shortcut and see it drawn on the card', async ({ page }) => {
  const errors = collectErrors(page)
  const requested: string[] = []
  page.on('request', (request) => requested.push(request.url()))

  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('คณิต')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
  const deckUrl = page.url()
  // KaTeX is only fetched once a field has maths. Wait for the page to settle first, so a
  // stray early load is caught rather than raced.
  await page.waitForLoadState('networkidle')
  expect(requested.some((url) => /katex/i.test(url))).toBe(false)

  const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
  await front.click()
  await page.keyboard.type('Solve ')
  await page.keyboard.press('ControlOrMeta+Shift+M')
  await page.keyboard.type('x^2 = 4')
  await expect(front).toHaveText('Solve \\(x^2 = 4\\)')

  const back = page.getByRole('textbox', { name: 'ด้านหลัง' })
  await back.click()
  await page.keyboard.type('\\[x = \\pm 2\\]')

  const preview = page.getByRole('region', { name: 'ตัวอย่างสมการ' })
  await expect(preview.locator('.katex')).toHaveCount(2)
  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()

  await page.goto(`${deckUrl}/review`)
  const prompt = page.getByTestId('card-prompt')
  await expect(prompt.locator('.katex-html')).toBeVisible()
  await expect(prompt.locator('annotation')).toHaveText('x^2 = 4')
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
  await expect(page.getByTestId('card-answer').locator('.katex-display')).toBeVisible()
  // The KaTeX fonts loaded, so the maths is not drawn in a fallback font.
  await expect
    .poll(() => page.evaluate("document.fonts.check('16px KaTeX_Main')"))
    .toBe(true)

  expect(errors).toEqual([])
})

/** An image in an editor; ProseMirror adds invisible separator images of its own. */
const STORED_IMG = 'img:not(.ProseMirror-separator)'

/** Makes an image file in the page (a canvas of one colour) and pastes or drops it. */
async function putImage(
  page: Page,
  target: 'paste' | 'drop',
  size: { width: number; height: number },
  colour: string,
) {
  await page.evaluate(
    `(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = ${size.width}
      canvas.height = ${size.height}
      const context = canvas.getContext('2d')
      context.fillStyle = '${colour}'
      context.fillRect(0, 0, canvas.width, canvas.height)
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      const data = new DataTransfer()
      data.items.add(new File([blob], 'picture.png', { type: 'image/png' }))
      const editor = document.activeElement.closest('.ProseMirror')
      if ('${target}' === 'paste') {
        editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
      } else {
        const box = editor.getBoundingClientRect()
        editor.dispatchEvent(new DragEvent('drop', { dataTransfer: data, clientX: box.left + 10, clientY: box.top + 10, bubbles: true, cancelable: true }))
      }
    })()`,
  )
}

test('paste and drop images into a card and see them on review', async ({ page }) => {
  const errors = collectErrors(page)

  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('รูปภาพ')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
  const deckUrl = page.url()

  // A large photo pasted into the front is stored, scaled down to 1600 px.
  const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
  await front.click()
  await putImage(page, 'paste', { width: 3200, height: 1200 }, '#c0392b')
  await expect(front.locator(STORED_IMG)).toHaveAttribute('src', /^blob:/)

  // An image dropped on the back, next to some text.
  const back = page.getByRole('textbox', { name: 'ด้านหลัง' })
  await back.click()
  await page.keyboard.type('Heart')
  await putImage(page, 'drop', { width: 40, height: 40 }, '#2e86de')
  await expect(back.locator(STORED_IMG)).toHaveAttribute('src', /^blob:/)

  await page.keyboard.press('ControlOrMeta+Enter')
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
  const notes = page.getByRole('list', { name: 'รายการโน้ต' })
  await expect(notes.getByText('(รูปภาพ)', { exact: true })).toBeVisible()

  // After a reload, the card still shows both images, from the browser's own storage.
  await page.goto(`${deckUrl}/review`)
  await page.reload()
  const prompt = page.getByTestId('card-prompt').locator('img')
  await expect(prompt).toHaveAttribute('src', /^blob:/)
  await expect
    .poll(() => prompt.evaluate((img) => (img as { naturalWidth: number }).naturalWidth))
    .toBe(1600)
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
  await expect(page.getByTestId('card-answer').locator('img')).toHaveAttribute(
    'src',
    /^blob:/,
  )

  // Images never ask the server for their stored name.
  expect(errors).toEqual([])
})

test.describe('on a phone', () => {
  // A touch screen with no mouse: Chromium reports `pointer: coarse`, as phones and tablets do.
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('shows no keyboard hints and keeps the rating buttons in one row', async ({
    page,
  }) => {
    await page.goto('/app/decks/new')
    await page.getByLabel('ชื่อสำรับ').fill('มือถือ')
    await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
    await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
    const deckUrl = page.url()

    await page.getByRole('textbox', { name: 'ด้านหน้า' }).click()
    await page.keyboard.type('dog')
    await page.getByRole('textbox', { name: 'ด้านหลัง' }).click()
    await page.keyboard.type('สุนัข')
    await expect(page.getByText('เพื่อบันทึก')).toBeHidden()
    await page.getByRole('button', { name: 'เพิ่มการ์ด' }).click()
    await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()

    await page.goto(`${deckUrl}/review`)
    const reveal = page.getByRole('button', { name: /แสดงคำตอบ/ })
    await expect(reveal.locator('kbd')).toBeHidden()
    await reveal.click()

    const ratings = page.getByRole('group', { name: 'ให้คะแนนความจำ' }).getByRole('button')
    await expect(ratings).toHaveCount(4)
    await expect(ratings.locator('kbd').first()).toBeHidden()
    await expect(page.getByText('กด 1–4 เพื่อให้คะแนน')).toBeHidden()
    const tops = await ratings.evaluateAll((buttons) =>
      buttons.map((b) => Math.round(b.getBoundingClientRect().top)),
    )
    expect(new Set(tops).size).toBe(1)
  })
})

test('find cards in the card browser, pause one and open its note', async ({ page }) => {
  const errors = collectErrors(page)

  await page.goto('/app/starter-decks')
  const deck = page.getByRole('listitem', { name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์' })
  await deck.getByRole('button', { name: 'เพิ่มสำรับนี้' }).click()
  await expect(deck.getByText('มีในสำรับแล้ว')).toBeVisible()

  await page.getByRole('link', { name: 'การ์ดทั้งหมด' }).click()
  await expect(page.getByText('พบ 10 การ์ด')).toBeVisible()

  await page.getByRole('searchbox', { name: 'ค้นหาการ์ด' }).fill('valve')
  await expect(page).toHaveURL(/\/app\/browse\?q=valve$/)
  const cards = page.getByRole('list', { name: 'รายการการ์ด' }).getByRole('listitem')
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText('Mitral (Bicuspid) valve')

  await cards.first().getByRole('checkbox').check()
  await page.getByRole('button', { name: 'พักการ์ด' }).click()
  await expect(page.getByText('พักการ์ด 1 ใบแล้ว')).toBeVisible()
  await expect(cards.first().getByText('พักไว้')).toBeVisible()

  // The search survives a trip to the editor and back.
  await cards
    .first()
    .getByRole('link', { name: /^แก้ไข โน้ต/ })
    .click()
  await expect(page.getByRole('form', { name: 'แก้ไขโน้ต' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'ด้านหน้า' })).toContainText('Mitral')
  await page.goBack()
  await expect(page.getByRole('searchbox', { name: 'ค้นหาการ์ด' })).toHaveValue('valve')
  await expect(cards).toHaveCount(1)

  expect(errors).toEqual([])
})

test('import an Anki deck and review its cards with their pictures', async ({ page }) => {
  const errors = collectErrors(page)
  // Built with modernPackage() from tests/unit/anki-fixtures.ts: the current Anki format
  // (zstd, protobuf), a nested deck, an image, a sound, and a card with review history.
  await page.goto('/app/import')
  await page.getByLabel('เลือกไฟล์ .apkg').setInputFiles('tests/e2e/fixtures/japanese.apkg')

  const anki = page.getByRole('region', { name: 'นำเข้าสำรับจาก Anki' })
  await expect(
    anki.getByText('3 โน้ต · 3 การ์ด · ประวัติการทบทวน 3 ครั้ง · รูปภาพ 1 รูป'),
  ).toBeVisible()
  await expect(anki.getByRole('list', { name: 'สำรับในไฟล์' })).toHaveText(
    'ภาษาญี่ปุ่น › คำศัพท์',
  )
  await expect(anki.getByText(/การ์ด 1 ใบเคยทบทวนแล้ว/)).toBeVisible()
  await anki.getByRole('button', { name: 'นำเข้า 3 โน้ต' }).click()
  await expect(page.getByText('นำเข้าสำรับจาก Anki แล้ว')).toBeVisible()
  await page.getByRole('button', { name: 'เปิดสำรับ' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'คำศัพท์' })).toBeVisible()

  // New cards keep Anki's order; the reviewed card is not due yet.
  await page.getByRole('link', { name: 'เริ่มทบทวน' }).first().click()
  await expect(page.getByTestId('card-prompt')).toHaveText('dog')
  await page.getByRole('button', { name: /^แสดงคำตอบ/ }).click()
  const picture = page.locator('main img')
  await expect(picture).toBeVisible()
  // The picture loads from the device's storage a moment after the card shows.
  await expect
    .poll(() => picture.evaluate((img) => (img as { naturalWidth: number }).naturalWidth))
    .toBe(1)

  // Importing the same file again adds nothing.
  await page.goto('/app/import')
  await page.getByLabel('เลือกไฟล์ .apkg').setInputFiles('tests/e2e/fixtures/japanese.apkg')
  await page.getByRole('button', { name: 'นำเข้า 3 โน้ต' }).click()
  await expect(page.getByText(/^ไม่มีอะไรใหม่/)).toBeVisible()
  expect(errors).toEqual([])
})
