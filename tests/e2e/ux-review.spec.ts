import { expect, type Page, test } from './fixtures.ts'

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

// UX-01: Protect unsaved cards (new cards, existing notes, in-app links, browser Back, clean editor)
test.describe('UX-01 unsaved card guard', () => {
  test('warns before leaving with unsaved edits and never prompts when clean or saved', async ({
    page,
  }) => {
    const errors = collectErrors(page)

    await page.goto('/app/decks/new')
    await page.getByLabel('ชื่อสำรับ').fill('กันข้อมูลหาย')
    await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
    await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
    const deckUrl = page.url()

    // Clean editor (even after switching note type) leaves without prompting.
    await page.getByText('เติมคำ (1 การ์ดต่อช่อง)').click()
    await page.getByRole('link', { name: 'สำรับการ์ด' }).first().click()
    await expect(page).toHaveURL(/\/app$/)
    expect(page.getByRole('dialog')).toBeHidden()

    // Return to deck and type a new draft.
    await page.getByRole('link', { name: 'เพิ่มการ์ด' }).first().click()
    await expect(page).toHaveURL(deckUrl)
    const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
    const back = page.getByRole('textbox', { name: 'ด้านหลัง' })
    await front.click()
    await page.keyboard.type('คำถามร่างไว้')
    await back.click()
    await page.keyboard.type('คำตอบร่างไว้')

    // In-app link prompts; staying keeps all entered content.
    await page.getByRole('link', { name: 'สำรับการ์ด' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'ยังไม่ได้บันทึกการแก้ไข' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'อยู่หน้านี้ต่อ' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(deckUrl)
    await expect(front).toHaveText('คำถามร่างไว้')
    await expect(back).toHaveText('คำตอบร่างไว้')

    // Browser Back also prompts; staying keeps all entered content.
    await page.goBack()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'อยู่หน้านี้ต่อ' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(deckUrl)
    await expect(front).toHaveText('คำถามร่างไว้')

    // Saving clears the dirty state so leaving afterward does not prompt.
    await page.getByRole('button', { name: 'เพิ่มการ์ด', exact: true }).click()
    await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
    await page.getByRole('link', { name: 'สำรับการ์ด' }).first().click()
    await expect(page).toHaveURL(/\/app$/)

    // Editing an existing note protects unsaved edits on Back and clears after saving.
    await page.getByRole('link', { name: 'เพิ่มการ์ด' }).first().click()
    await page
      .getByRole('list', { name: 'รายการโน้ต' })
      .getByRole('button', { name: /^แก้ไข โน้ต/ })
      .first()
      .click()
    await expect(page.getByRole('form', { name: 'แก้ไขโน้ต' })).toBeVisible()
    await back.click()
    await page.keyboard.type(' เพิ่มเติม')

    await page.goBack()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'อยู่หน้านี้ต่อ' }).click()
    await expect(back).toContainText('เพิ่มเติม')

    // Discarding allows leaving.
    await page.getByRole('link', { name: 'สำรับการ์ด' }).first().click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'ละทิ้งและออก' }).click()
    await expect(page).toHaveURL(/\/app$/)

    expect(errors).toEqual([])
  })
})

// UX-02: First answer immediately tappable on tutorial auto-start at 320 and 390 px
for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test.describe(`UX-02 immediate first tap at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })

    test('reveals and rates the first tutorial card on the first tap without waiting for the toast', async ({
      page,
    }) => {
      const errors = collectErrors(page)

      await page.goto('/app/starter-decks')
      const tutorial = page.getByRole('listitem', { name: 'รู้จัก Ebbflow ใน 5 ใบ' })
      await tutorial.getByRole('button', { name: 'เพิ่มและเริ่มทบทวน' }).tap()

      const reveal = page.getByRole('button', { name: /แสดงคำตอบ/ })
      await expect(reveal).toBeVisible()
      // Toast provides accessible feedback and omits the redundant "เปิดสำรับ" action.
      const toastRegion = page.getByRole('region', { name: 'การแจ้งเตือน' })
      await expect(
        toastRegion.getByText(/เพิ่มสำรับ "รู้จัก Ebbflow ใน 5 ใบ" แล้ว/),
      ).toBeVisible()
      await expect(toastRegion.getByRole('button', { name: 'เปิดสำรับ' })).toHaveCount(0)

      // Tap the exact centre of "แสดงคำตอบ" immediately, without dismissing the toast.
      const box = await reveal.boundingBox()
      expect(box).not.toBeNull()
      await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2)

      const answer = page.getByTestId('card-answer')
      const ratings = page.getByRole('group', { name: 'ให้คะแนนความจำ' })
      await expect(answer).toBeInViewport({ ratio: 1 })
      await expect(ratings.getByRole('button')).toHaveCount(4)
      await expect(ratings).toBeInViewport({ ratio: 1 })
      const answerBottom = await answer.evaluate(
        (el) => el.getBoundingClientRect().bottom,
      )
      const barTop = await ratings.evaluate(
        (el) => el.parentElement!.getBoundingClientRect().top,
      )
      expect(answerBottom).toBeLessThanOrEqual(barTop)
      await page.getByRole('button', { name: /^ดี/ }).tap()
      await expect(
        page.getByRole('progressbar', { name: 'ความคืบหน้าวันนี้' }),
      ).toHaveAttribute('value', '1')

      // Ordinary starter decks keep their "เปิดสำรับ" shortcut on the toast.
      await page.goto('/app/starter-decks')
      const med = page.getByRole('listitem', { name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์' })
      await med.getByRole('button', { name: 'เพิ่มสำรับนี้' }).tap()
      await expect(toastRegion.getByRole('button', { name: 'เปิดสำรับ' })).toBeVisible()
      await page.reload()
      await med.getByRole('link', { name: 'เริ่มทบทวน' }).tap()
      await expect(page.getByTestId('card-prompt')).toBeVisible()

      expect(errors).toEqual([])
    })
  })
}

test('small phone shows the tutorial, returning review action and daily chart', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/app')
  const start = page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' })
  await expect(start).toBeEnabled()
  await expect(start).toBeInViewport({ ratio: 1 })
  await start.click()
  await expect(page.getByTestId('card-prompt')).toBeVisible()
  await page.goto('/app')
  await expect(page.getByRole('link', { name: 'เริ่มทบทวน' })).toBeInViewport({ ratio: 1 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/app/stats')
  await expect(
    page
      .getByRole('figure', { name: /จำนวนครั้งที่ตอบต่อวัน/ })
      .locator('svg')
      .first(),
  ).toBeInViewport()
})

test('Tab then Space or Enter saves the focused grade and undo removes it', async ({
  page,
}) => {
  await page.goto('/app')
  await page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' }).click()
  const progress = page.getByRole('progressbar')
  const ratings = page.getByRole('group', { name: 'ให้คะแนนความจำ' }).getByRole('button')
  for (const key of ['Space', 'Enter']) {
    for (let grade = 1; grade <= 4; grade++) {
      await page.getByRole('button', { name: /แสดงคำตอบ/ }).press('Space')
      await expect(page.getByTestId('card-answer')).toBeFocused()
      for (let tab = 0; tab < grade; tab++) await page.keyboard.press('Tab')
      await expect(ratings.nth(grade - 1)).toBeFocused()
      await page.keyboard.press(key)
      await expect(progress).toHaveAttribute('value', '1')
      const saved = await page.evaluate(
        () =>
          new Promise<number[]>((resolve, reject) => {
            const open = indexedDB.open('ebbflow')
            open.addEventListener('error', () => reject(open.error))
            open.addEventListener('success', () => {
              const db = open.result
              const logs = db.transaction('reviewLogs').objectStore('reviewLogs').getAll()
              logs.addEventListener('success', () =>
                resolve(logs.result.map((log) => log.rating)),
              )
              logs.addEventListener('error', () => reject(logs.error))
              db.close()
            })
          }),
      )
      expect(saved).toEqual([grade])
      await page.getByRole('button', { name: 'เลิกทำ' }).click()
      await expect(progress).toHaveAttribute('value', '0')
    }
  }
})

test('first card on a small screen, Space respects focus and the next review is visible', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 5, 10, 12))
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('คำศัพท์')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await page.getByRole('button', { name: 'เขียนการ์ดใบแรก' }).click()
  await expect(page.getByRole('link', { name: 'เริ่มทบทวน' })).toHaveCount(0)
  await page.getByRole('textbox', { name: 'ด้านหน้า' }).fill('house')
  await page.getByRole('textbox', { name: 'ด้านหลัง' }).fill('บ้าน')
  await page.getByRole('button', { name: 'เพิ่มการ์ด', exact: true }).click()
  const study = page.getByRole('link', { name: 'ทบทวน 1 ใบ', exact: true })
  await expect(study).toBeInViewport({ ratio: 1 })
  await expect(
    page.getByRole('link', { name: 'สำรองข้อมูล', exact: true }),
  ).toHaveAttribute('href', '/app/import#backup')
  await study.click()
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).press('Space')
  const again = page.getByRole('button', { name: /^อีกครั้ง/ })
  await expect(again).toContainText('ฝึกซ้ำทันที')
  await again.press('Space')
  await expect(page.getByText(/จึงให้ฝึกซ้ำก่อนเวลา/)).toBeVisible()
  await expect(page.getByTestId('card-prompt')).toHaveText('house')
  await page.getByRole('button', { name: 'เลิกทำ' }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '0')
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
  await page.getByRole('button', { name: /^ง่าย/ }).press('Enter')
  await expect(page.getByText(/ทบทวนครั้งถัดไป/)).toBeVisible()
  await page.goto('/app')
  await expect(page.getByText(/ทบทวนครั้งถัดไป/)).toBeVisible()
})

test('tutorial leads to a new deck and changes to daily limits are protected', async ({
  page,
}) => {
  await page.goto('/app')
  await page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' }).click()
  await expect(page.getByTestId('card-prompt')).toBeVisible()
  await page.goto('/app')
  await page.getByRole('link', { name: 'เริ่มทบทวน' }).click()
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
    await page.getByRole('button', { name: /^ง่าย/ }).click()
  }
  await page.getByRole('link', { name: 'สร้างสำรับของฉัน' }).click()
  await page.getByLabel('ชื่อสำรับ').fill('ทบทวนเอง')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await page.getByRole('link', { name: 'ตั้งค่า', exact: true }).click()
  const limit = page.getByLabel('การ์ดใหม่ต่อวัน')
  await limit.fill('7')
  const leave = page.getByRole('link', { name: 'ทบทวนเอง', exact: true })
  await leave.click()
  await page.getByRole('button', { name: 'อยู่หน้านี้ต่อ' }).click()
  await expect(limit).toHaveValue('7')
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.getByText('บันทึกการตั้งค่าแล้ว')).toBeVisible()
  await leave.click()
  await expect(page.getByRole('heading', { name: 'ทบทวนเอง' })).toBeVisible()
})

test('long answers scroll clear of ratings and long deck names wrap in search results', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('ภาษา::' + 'Vocabulary'.repeat(8))
  await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
  await page.getByRole('textbox', { name: 'ด้านหน้า' }).fill('คำถาม')
  await page.getByRole('textbox', { name: 'ด้านหลัง' }).fill('คำตอบยาว '.repeat(80))
  await page.getByRole('button', { name: 'เพิ่มการ์ด', exact: true }).click()
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
  await page.getByRole('link', { name: 'เริ่มทบทวน' }).click()
  await page.getByRole('button', { name: /แสดงคำตอบ/ }).click()
  const answer = page.getByTestId('card-answer')
  await expect(answer).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const bottom = await answer.evaluate((el) => el.getBoundingClientRect().bottom)
  const top = await page
    .getByRole('group', { name: 'ให้คะแนนความจำ' })
    .evaluate((el) => el.parentElement!.getBoundingClientRect().top)
  expect(bottom).toBeLessThanOrEqual(top)
  await page.goto('/app/browse')
  await expect(page.getByText(/Vocabulary/).first()).toBeAttached()
  await expect(page.getByRole('list', { name: 'รายการการ์ด' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('the public sample supports keyboard review and manual steps with reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const demo = page.getByRole('region', { name: 'ลองทบทวนการ์ด' })
  const reveal = demo.getByRole('button', { name: 'แสดงคำตอบ' })
  await reveal.press('Enter')
  await demo.getByRole('button', { name: /^ดี/ }).press('Enter')
  await expect(demo.getByRole('status')).toContainText('18 วัน')
  await expect(reveal).toBeFocused()
  await demo.getByRole('button', { name: 'รีเซ็ตตัวอย่าง' }).click()
  await expect(demo.getByText('1 / 3')).toBeVisible()
  const front = page.getByLabel('ด้านหน้า · คำถาม')
  await front.fill('cat')
  await page.getByLabel('ด้านหลัง · คำตอบ').fill('แมว')
  await page.getByRole('button', { name: 'ลองทบทวนการ์ดใบนี้' }).click()
  const preview = page.getByRole('region', { name: 'ตัวอย่างการ์ด' })
  await expect(preview).toContainText('cat')
  await expect(preview).not.toContainText('แมว')
  await preview.getByRole('button', { name: 'แสดงคำตอบ' }).click()
  await expect(preview).toContainText('แมว')
  await preview.getByRole('button', { name: 'แก้ไขการ์ด' }).click()
  await expect(front).toHaveValue('cat')
  await expect(page.getByLabel('ด้านหลัง · คำตอบ')).toHaveValue('แมว')
  await page.getByRole('button', { name: 'เล่นตัวอย่าง', exact: true }).click()
  await page.getByRole('button', { name: '4 FSRS-7' }).press('Enter')
  await expect(page.getByRole('button', { name: 'เล่นตัวอย่าง', exact: true })).toBeVisible()
  await expect(page.getByText(/S 1\.0d → 6\.2d/)).toBeVisible()
})

// UX-03: Align demo, feature list, pricing and FAQ
test('UX-03 landing page links both import examples to /app/import with consistent copy', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await page.goto('/')

  const demo = page.locator('#demo')
  await expect(demo.getByRole('link', { name: 'นำเข้า .apkg' })).toHaveAttribute(
    'href',
    '/app/import',
  )
  await expect(demo.getByRole('link', { name: 'นำเข้า CSV' })).toHaveAttribute(
    'href',
    '/app/import',
  )
  await expect(page.getByText('เร็ว ๆ นี้')).toHaveCount(0)
  await expect(page.getByText('ยังไม่พร้อมใช้งาน')).toHaveCount(0)

  await demo.getByRole('link', { name: 'นำเข้า .apkg' }).click()
  await expect(page).toHaveURL(/\/app\/import$/)
  expect(errors).toEqual([])
})

// UX-04: Public navigation fits small phones at 320 and 390 px
for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test.describe(`UX-04 public navigation at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })

    test('keeps logo and CTA on one row and reaches all sections from both pages', async ({
      page,
    }) => {
      const errors = collectErrors(page)

      for (const path of ['/', '/how-fsrs-works']) {
        await page.goto(path)
        const banner = page.getByRole('banner')
        const logo = banner.getByRole('link', { name: 'หน้าหลัก Ebbflow' })
        const openApp = banner.getByRole('link', { name: 'เปิดแอป' })
        const menuBtn = banner.getByRole('button', { name: 'เมนู นำทาง' })

        const [logoBox, appBox, menuBox] = await Promise.all([
          logo.boundingBox(),
          openApp.boundingBox(),
          menuBtn.boundingBox(),
        ])
        expect(logoBox).not.toBeNull()
        expect(appBox).not.toBeNull()
        expect(menuBox).not.toBeNull()
        // Same single horizontal row and single-line height, no clipping.
        expect(Math.abs(logoBox!.y - appBox!.y)).toBeLessThan(16)
        expect(logoBox!.height).toBeLessThan(48)
        expect(appBox!.height).toBeLessThan(48)
        expect(appBox!.x + appBox!.width).toBeLessThanOrEqual(viewport.width)

        const overflow = await page.evaluate<number>(
          'document.documentElement.scrollWidth - document.documentElement.clientWidth',
        )
        expect(overflow).toBeLessThanOrEqual(0)
      }

      // From /how-fsrs-works, open menu by touch and jump to #pricing on /.
      await page.goto('/how-fsrs-works')
      const toggle = page.getByRole('button', { name: 'เมนู นำทาง' })
      await toggle.tap()
      const mobileNav = page.getByRole('navigation', { name: 'เมนูหลักบนมือถือ' })
      await expect(mobileNav).toBeVisible()
      for (const label of ['วิธีใช้งาน', 'การทำงานของ FSRS', 'ราคา', 'คำถามที่พบบ่อย']) {
        await expect(mobileNav.getByRole('link', { name: label })).toBeVisible()
      }
      await mobileNav.getByRole('link', { name: 'ราคา' }).tap()
      await expect(page).toHaveURL(/\/#pricing$/)
      await expect(page.locator('#pricing')).toBeInViewport()

      // Keyboard open, Escape closes and returns focus to toggle.
      await page.getByRole('button', { name: 'เมนู นำทาง' }).focus()
      await page.keyboard.press('Enter')
      await expect(mobileNav).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(mobileNav).toBeHidden()
      await expect(page.getByRole('button', { name: 'เมนู นำทาง' })).toBeFocused()

      // Keyboard navigate to guide.
      await page.keyboard.press('Enter')
      await mobileNav.getByRole('link', { name: 'การทำงานของ FSRS' }).focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/how-fsrs-works$/)

      expect(errors).toEqual([])
    })
  })
}

// UX-05: Direct tutorial start from empty state, double-tap adds only one deck
test.describe('UX-05 direct tutorial start', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('starts tutorial directly from empty state and ignores double taps', async ({
    page,
  }) => {
    const errors = collectErrors(page)

    await page.goto('/app')
    await expect(page.getByText('ยังไม่มีสำรับ')).toBeVisible()
    // Manual creation, import, and starter catalogue remain easy to find.
    await expect(page.getByRole('link', { name: 'สร้างสำรับใหม่' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'นำเข้าและสำรองข้อมูล' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'เลือกสำรับพร้อมใช้งาน' })).toBeVisible()

    // Trigger rapid double click/tap on the direct tutorial action.
    const startBtn = page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' })
    await startBtn.dblclick()

    await expect(page).toHaveURL(/\/app\/decks\/[^/]+\/review$/)
    await expect(page.getByTestId('card-prompt')).toBeVisible()

    // Going back shows the normal deck list with exactly one tutorial deck.
    await page.goto('/app')
    const list = page.getByRole('list', { name: 'รายการสำรับ' })
    await expect(list.locator('> li')).toHaveCount(1)
    await expect(
      list.getByRole('listitem', { name: 'รู้จัก Ebbflow ใน 5 ใบ' }),
    ).toBeVisible()
    expect(errors).toEqual([])
  })
})

// UX-06 & UX-07: Mobile editor tools and deck detail quick jumps at 390x844
test.describe('UX-06 and UX-07 mobile editor and deck navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('exposes math, sound, image and cloze tools in both fields by touch and keyboard', async ({
    page,
  }) => {
    const errors = collectErrors(page)

    await page.goto('/app/decks/new')
    await page.getByLabel('ชื่อสำรับ').fill('เครื่องมือ')
    await page.getByRole('button', { name: 'สร้างสำรับ' }).click()
    await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)

    const toolbars = page.getByRole('toolbar', { name: 'จัดรูปแบบข้อความ' })
    await expect(toolbars).toHaveCount(2)

    for (const [index, fieldLabel] of ['ด้านหน้า', 'ด้านหลัง'].entries()) {
      const toolbar = toolbars.nth(index)
      const textbox = page.getByRole('textbox', { name: fieldLabel })

      // Math, sound and image buttons are visible inside the viewport (not clipped offscreen).
      for (const toolName of ['แทรกสมการ', 'แทรกเสียง', 'แทรกรูปภาพ']) {
        const btn = toolbar.getByRole('button', { name: toolName })
        await expect(btn).toBeVisible()
        const box = await btn.boundingBox()
        expect(box).not.toBeNull()
        expect(box!.x + box!.width).toBeLessThanOrEqual(390)
      }

      // Preserve insertion point when inserting equation by touch.
      await textbox.tap()
      await page.keyboard.type('ab')
      await page.keyboard.press('ArrowLeft')
      await toolbar.getByRole('button', { name: 'แทรกสมการ' }).tap()
      await page.keyboard.type('x')
      await expect(textbox).toHaveText('a\\(x\\)b')

      // Insert sound by touch.
      const soundChooser = page.waitForEvent('filechooser')
      await toolbar.getByRole('button', { name: 'แทรกเสียง' }).tap()
      await (
        await soundChooser
      ).setFiles({
        name: `clip-${index}.mp3`,
        mimeType: 'audio/mpeg',
        buffer: Buffer.from('audio'),
      })
      await expect(textbox.getByRole('button', { name: /เล่นเสียง/ })).toBeVisible()

      // Insert image by keyboard from the toolbar.
      await toolbar.getByRole('button', { name: 'ตัวหนา' }).focus()
      await page.keyboard.press('End')
      const imgBtn = toolbar.getByRole('button', { name: 'แทรกรูปภาพ' })
      await expect(imgBtn).toBeFocused()
      const [imgChooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        imgBtn.press('Enter'),
      ])
      await imgChooser.setFiles({
        name: `pic-${index}.png`,
        mimeType: 'image/png',
        buffer: ONE_PIXEL_PNG,
      })
      await expect(textbox.locator('img:not(.ProseMirror-separator)')).toHaveAttribute(
        'src',
        /^blob:/,
      )
    }

    // Labelled overflow control reveals secondary formatting tools.
    const moreBtn = page.getByRole('button', { name: 'เพิ่ม เครื่องมือจัดรูปแบบ' }).first()
    await expect(moreBtn).toBeVisible()
    await moreBtn.tap()
    const underline = toolbars.first().getByRole('button', { name: 'ขีดเส้นใต้' })
    await underline.tap()
    // TipTap restores focus on the next animation frame after a formatting command.
    await expect(page.getByRole('textbox', { name: 'ด้านหน้า' })).toBeFocused()
    await moreBtn.press('Enter')
    await expect(underline).toBeHidden()
    await page.keyboard.press('Shift+Tab')
    await expect(toolbars.first().getByRole('button', { name: 'ตัวหนา' })).toBeFocused()

    // Cloze control remains accessible alongside insert tools.
    await page.getByText('เติมคำ (1 การ์ดต่อช่อง)').tap()
    await expect(toolbars.first().getByRole('button', { name: 'ซ่อนคำ' })).toBeVisible()
    await expect(
      toolbars.first().getByRole('button', { name: 'แทรกรูปภาพ' }),
    ).toBeVisible()

    expect(errors).toEqual([])
  })

  test('keeps both toolbars fully visible in side-by-side touch editors', async ({
    page,
  }) => {
    await page.goto('/app/decks/new')
    await page.getByLabel('ชื่อสำรับ').fill('แท็บเล็ต')
    await page.getByRole('button', { name: 'สร้างสำรับ' }).tap()
    const toolbars = page.getByRole('toolbar')
    await expect(toolbars).toHaveCount(2)

    for (const width of [1024, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      for (const toolbar of await toolbars.all()) {
        await toolbar.scrollIntoViewIfNeeded()
        for (const name of ['แทรกสมการ', 'แทรกเสียง', 'แทรกรูปภาพ']) {
          await expect(toolbar.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
        }
      }
    }
  })

  test('provides direct focus jumps between editor and notes while preserving drafts', async ({
    page,
  }) => {
    const errors = collectErrors(page)

    // Populated deck (tutorial)
    await page.goto('/app')
    await page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' }).tap()
    await expect(page).toHaveURL(/\/app\/decks\/([^/]+)\/review$/)
    const deckUrl = page.url().replace(/\/review$/, '')
    await page.goto(deckUrl)

    const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
    await expect(front).toBeInViewport()
    expect(await front.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(804)
    await front.tap()
    await page.keyboard.type('โน้ตที่ยังไม่ได้บันทึก')

    const nav = page.getByRole('navigation', { name: 'ทางลัดในสำรับ' })
    await nav.getByRole('button', { name: 'โน้ตในสำรับ (5)' }).tap()
    await expect(
      page.getByRole('heading', { level: 2, name: 'โน้ตในสำรับ (5)' }),
    ).toBeFocused()
    await expect(front).toHaveText('โน้ตที่ยังไม่ได้บันทึก')

    await nav.getByRole('button', { name: 'เขียนการ์ดใหม่' }).tap()
    await expect(front).toBeFocused()
    await expect(front).toHaveText('โน้ตที่ยังไม่ได้บันทึก')

    // Save draft so we can navigate cleanly to /app/browse and test direct edit link.
    await page.getByRole('textbox', { name: 'ด้านหลัง' }).tap()
    await page.keyboard.type('คำตอบ')
    await page.getByRole('button', { name: 'เพิ่มการ์ด', exact: true }).tap()
    await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()

    await page.goto('/app/browse')
    await page
      .getByRole('list', { name: 'รายการการ์ด' })
      .getByRole('link', { name: /^แก้ไข โน้ต/ })
      .first()
      .tap()
    await expect(page.getByRole('form', { name: 'แก้ไขโน้ต' })).toBeVisible()

    // Empty deck also supports both jumps cleanly.
    await page.goto('/app/decks/new')
    await page.getByLabel('ชื่อสำรับ').fill('สำรับว่าง')
    await page.getByRole('button', { name: 'สร้างสำรับ' }).tap()
    await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)
    const emptyNav = page.getByRole('navigation', { name: 'ทางลัดในสำรับ' })
    await emptyNav.getByRole('button', { name: 'โน้ตในสำรับ (0)' }).tap()
    await expect(
      page.getByRole('heading', { level: 2, name: 'โน้ตในสำรับ (0)' }),
    ).toBeFocused()
    await page.getByRole('button', { name: 'เขียนการ์ดใบแรก' }).tap()
    await expect(page.getByRole('textbox', { name: 'ด้านหน้า' })).toBeFocused()

    expect(errors).toEqual([])
  })
})

// UX-08: Mobile card browser fits >= 2 full tutorial rows after selecting the first result
test.describe('UX-08 mobile card browser selection visibility', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('keeps search, active filters, selection count and at least two full tutorial rows visible', async ({
    page,
  }) => {
    const errors = collectErrors(page)

    await page.goto('/app')
    await page.getByRole('button', { name: 'เริ่มสำรับสอนใช้งาน 5 ใบ' }).tap()
    await expect(page.getByTestId('card-prompt')).toBeVisible()

    await page.goto('/app/browse')
    const rows = page.getByRole('list', { name: 'รายการการ์ด' }).getByRole('listitem')
    await expect(rows).toHaveCount(5)

    // Select the first tutorial card.
    await rows.first().getByRole('checkbox').check()
    await expect(page.getByRole('searchbox', { name: 'ค้นหาการ์ด' })).toBeVisible()
    await expect(page.getByText('เลือก 1 จาก 5 การ์ด')).toBeVisible()

    // Count how many full tutorial rows fit completely in the 390x844 viewport.
    const fullVisibleRows = await rows.evaluateAll(
      (items) =>
        items.filter((el) => {
          const rect = el.getBoundingClientRect()
          return rect.top >= 0 && rect.bottom <= window.innerHeight
        }).length,
    )
    expect(fullVisibleRows).toBeGreaterThanOrEqual(2)

    // Filter changes keep active filter chips visible even after collapsing filters.
    const filterToggle = page.getByRole('button', { name: /^ตัวกรอง/ })
    await filterToggle.tap()
    await page.getByLabel('สถานะ').tap()
    await page.getByRole('option', { name: 'ใหม่' }).tap()
    await filterToggle.tap()
    await expect(page.getByRole('button', { name: /สถานะ: ใหม่/ })).toBeVisible()
    await page.getByRole('button', { name: 'ล้างตัวกรอง' }).tap()
    await expect(rows).toHaveCount(5)

    const search = page.getByRole('searchbox', { name: 'ค้นหาการ์ด' })
    await search.fill('ไม่มีการ์ดชื่อนี้')
    await expect(page.getByText('พบ 0 การ์ด')).toBeVisible()
    await page.getByRole('button', { name: 'ล้างคำค้น ไม่มีการ์ดชื่อนี้' }).tap()
    await expect(page.getByText('เลือก 1 จาก 5 การ์ด')).toBeVisible()

    // Selecting multiple cards shows accurate note scope.
    await rows.nth(1).getByRole('checkbox').check()
    await expect(page.getByText('เลือก 2 จาก 5 การ์ด')).toBeVisible()
    await page.getByRole('button', { name: 'ลบ' }).tap()
    await expect(page.getByText(/ลบ 2 โน้ต/)).toBeVisible()

    expect(errors).toEqual([])
  })
})

// UX-09: Backup and restore easy to locate on /app/import
test.describe('UX-09 backup jump, empty restore and cancel replace', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('jumps to backup by touch and keyboard, restores into empty library and cancels replace', async ({
    page,
  }) => {
    const errors = collectErrors(page)

    const backupPayload = JSON.stringify({
      version: 3,
      exportedAt: Date.now(),
      decks: [
        {
          id: 'deck-1',
          name: 'สำรับจากไฟล์สำรอง',
          configId: 'default',
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      deckConfigs: [],
      notes: [
        {
          id: 'note-1',
          deckId: 'deck-1',
          type: 'basic',
          fields: { Front: '<p>hello</p>', Back: '<p>สวัสดี</p>' },
          tags: [],
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      cards: [
        {
          id: 'card-1',
          noteId: 'note-1',
          deckId: 'deck-1',
          ordinal: 0,
          due: 1000,
          lastReview: null,
          stability: 0,
          difficulty: 0,
          state: 0,
          scheduleStatus: 'new',
          scheduledDays: 0,
          learningStep: 0,
          reps: 0,
          lapses: 0,
          suspended: false,
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      reviewLogs: [],
      media: [],
    })

    await page.goto('/app/import')
    const jumpLink = page.getByRole('link', { name: 'ไปที่สำรองและกู้คืนข้อมูล' })
    await expect(jumpLink).toBeInViewport()
    await expect(page.getByText(/ต่างจาก CSV ที่เก็บเฉพาะข้อความและแท็ก/)).toBeVisible()

    const backupHeading = page.getByRole('heading', {
      level: 2,
      name: 'สำรองและกู้คืนข้อมูล',
    })

    // Touch jump
    await jumpLink.tap()
    await expect(backupHeading).toBeInViewport()
    await expect(backupHeading).toBeFocused()

    // Scroll back to top and test keyboard jump
    await page.evaluate(() => window.scrollTo(0, 0))
    await jumpLink.focus()
    await page.keyboard.press('Enter')
    await expect(backupHeading).toBeInViewport()
    await expect(backupHeading).toBeFocused()

    // Restore into an empty library
    await page.getByLabel('เลือกไฟล์สำรองเพื่อกู้คืน').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(backupPayload),
    })
    await page.getByRole('button', { name: 'กู้คืนข้อมูล' }).tap()
    await expect(page.getByText('กู้คืนข้อมูลแล้ว')).toBeVisible()

    // Pick another backup and cancel replacing the existing library
    const secondPayload = backupPayload.replace('สำรับจากไฟล์สำรอง', 'สำรับชุดใหม่')
    await page.getByLabel('เลือกไฟล์สำรองเพื่อกู้คืน').setInputFiles({
      name: 'replace.json',
      mimeType: 'application/json',
      buffer: Buffer.from(secondPayload),
    })
    await page.getByRole('radio', { name: 'แทนที่ข้อมูลทั้งหมด' }).check()
    await page.getByRole('button', { name: 'กู้คืนข้อมูล' }).tap()

    const confirm = page.getByRole('alertdialog', { name: 'ยืนยันแทนที่ข้อมูลทั้งหมด' })
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'ยกเลิก' }).tap()
    await expect(confirm).toBeHidden()

    // Original deck is untouched.
    await page.goto('/app')
    await expect(page.getByRole('listitem', { name: 'สำรับจากไฟล์สำรอง' })).toBeVisible()
    await expect(page.getByRole('listitem', { name: 'สำรับชุดใหม่' })).toHaveCount(0)

    expect(errors).toEqual([])
  })
})
