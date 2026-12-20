import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from './fixtures.ts'

// The styled dropdown (src/components/ui/select.tsx) opens its list in a layer of its own,
// so its layout is checked here: on wide fields (Stats on a big screen) the options once
// stopped at 512px and the tick sat in the middle of the list.

async function addStarterDeck(page: Page) {
  await page.goto('/app/starter-decks')
  const deck = page.getByRole('listitem', { name: 'คำศัพท์การแพทย์และกายวิภาคศาสตร์' })
  await deck.getByRole('button', { name: 'เพิ่มสำรับนี้' }).click()
  await expect(deck.getByText('มีในสำรับแล้ว')).toBeVisible()
}

/** Every option fills the list's width, the tick hugs its right edge, all on screen. */
async function expectListLayout(page: Page) {
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  // Let the opening zoom finish; sizes below are layout sizes, which ignore it anyway.
  await list.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  )
  const layout = await list.evaluate((listbox) => {
    const viewport = listbox.querySelector<HTMLElement>('[data-radix-select-viewport]')!
    const style = getComputedStyle(viewport)
    // The room for options inside the card: its width less the list's own padding.
    const room =
      listbox.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const options = [...listbox.querySelectorAll<HTMLElement>('[role=option]')].map(
      (option) => option.offsetWidth,
    )
    const checked = listbox.querySelector<HTMLElement>(
      '[role=option][data-state=checked]',
    )!
    const tick = checked.lastElementChild as HTMLElement
    const box = listbox.getBoundingClientRect()
    return {
      room: Math.round(room),
      options,
      tickGap: checked.clientWidth - (tick.offsetLeft + tick.offsetWidth),
      onScreen: box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
    }
  })
  expect(layout.options.length).toBeGreaterThan(1)
  for (const width of layout.options) expect(width).toBe(layout.room)
  expect(layout.tickGap).toBeGreaterThanOrEqual(8)
  expect(layout.tickGap).toBeLessThanOrEqual(16)
  expect(layout.onScreen).toBe(true)
}

test('a wide dropdown lists its options across its whole width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await addStarterDeck(page)
  await page.goto('/app/stats')

  const deck = page.getByRole('combobox', { name: 'สำรับ' })
  await expect(deck).toHaveText('ทุกสำรับ')
  // While the list is open the rest of the page is hidden from screen readers (like a
  // dialog), so keep hold of the field itself rather than finding it by role again.
  const field = (await deck.elementHandle())!
  const before = await field.boundingBox()
  await deck.click()
  await expectListLayout(page)
  expect(await field.boundingBox(), 'the page does not move when the list opens').toEqual(
    before,
  )

  const { violations } = await new AxeBuilder({ page })
    .include('[role=listbox]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => v.id)).toEqual([])

  // Keyboard: arrow down to the deck, Enter picks it and closes the list.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(deck).not.toHaveText('ทุกสำรับ')
  await expect(deck).toBeFocused()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the dropdown list fits the screen and picks by tap', async ({ page }) => {
    await addStarterDeck(page)
    await page.goto('/app/decks/new')

    const parent = page.getByRole('combobox', { name: /อยู่ในสำรับ/ })
    await parent.tap()
    await expectListLayout(page)
    const option = page.getByRole('option').nth(1)
    const name = (await option.textContent())!
    await option.tap()
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(parent).toHaveText(name)
  })
})
