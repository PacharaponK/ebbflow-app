import { expect, test } from './fixtures.ts'

// A touch screen with no mouse, as phones are.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

/** An image in an editor; ProseMirror adds invisible separator images of its own. */
const STORED_IMG = 'img:not(.ProseMirror-separator)'

test('add a photo and a voice recording from a phone', async ({ page }) => {
  await page.goto('/app/decks/new')
  await page.getByLabel('ชื่อสำรับ').fill('จากมือถือ')
  await page.getByRole('button', { name: 'สร้างสำรับ' }).tap()
  await expect(page).toHaveURL(/\/app\/decks\/(?!new$)[^/]+$/)

  // A large photo, named by number with no type, as some phone galleries hand it over.
  const photo = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 4000
    canvas.height = 3000
    const context = canvas.getContext('2d')!
    context.fillStyle = '#27ae60'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.95),
    )
    return [...new Uint8Array(await blob!.arrayBuffer())]
  })
  const front = page.getByRole('textbox', { name: 'ด้านหน้า' })
  await front.tap()
  const imagePicker = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'แทรกรูปภาพ' }).first().tap()
  await (
    await imagePicker
  ).setFiles({ name: 'IMG_20261219.jpg', mimeType: '', buffer: Buffer.from(photo) })
  await expect(front.locator(STORED_IMG)).toHaveAttribute('src', /^blob:/)

  // A recording whose name has no extension, with a phone's type for M4A.
  const back = page.getByRole('textbox', { name: 'ด้านหลัง' })
  await back.tap()
  const soundPicker = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'แทรกเสียง' }).nth(1).tap()
  await (
    await soundPicker
  ).setFiles({ name: '1000012345', mimeType: 'audio/x-m4a', buffer: Buffer.from('rec') })
  await expect(back.getByRole('button', { name: /เล่นเสียง/ })).toBeVisible()

  // The pickers leave nothing behind in the page.
  await expect(page.locator('input[data-file-picker]')).toHaveCount(0)
  await page.getByRole('button', { name: 'เพิ่มการ์ด', exact: true }).tap()
  await expect(page.getByText('เพิ่มแล้ว 1 การ์ด')).toBeVisible()
})
