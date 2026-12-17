/// <reference lib="dom" />
import { expect, test } from './fixtures.ts'

for (const path of ['/', '/how-fsrs-works', '/app', '/offline.html']) {
  test(`${path} carries the content security policy`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.headers()['content-security-policy']).toContain(
      "frame-ancestors 'none'",
    )
    const policy = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content')
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval' 'sha256-")
  })
}

test('blocks a script injected into the page', async ({ page, cspViolations }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const ran = await page.evaluate(async () => {
    const script = document.createElement('script')
    script.textContent = 'window.injected = true'
    document.body.append(script)
    await new Promise((resolve) => setTimeout(resolve, 100))
    return 'injected' in window
  })
  expect(ran).toBe(false)
  await expect.poll(() => cspViolations.length).toBeGreaterThan(0)
  expect(cspViolations.every((text) => /script-src/.test(text))).toBe(true)
  cspViolations.length = 0
})

test('plays a stored sound under the policy', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const result = await page.evaluate(async () => {
    // A 0.1 s silent WAV, stored like an imported sound and played from its blob URL.
    const samples = 800
    const buffer = new ArrayBuffer(44 + samples * 2)
    const view = new DataView(buffer)
    const text = (at: number, value: string) =>
      [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)))
    text(0, 'RIFF')
    view.setUint32(4, 36 + samples * 2, true)
    text(8, 'WAVEfmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, 8000, true)
    view.setUint32(28, 16000, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    text(36, 'data')
    view.setUint32(40, samples * 2, true)
    const audio = new Audio(
      URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' })),
    )
    audio.muted = true
    return new Promise<string>((resolve) => {
      audio.addEventListener('canplaythrough', () => resolve('loaded'), { once: true })
      audio.addEventListener('error', () => resolve('blocked'), { once: true })
      audio.load()
    })
  })
  expect(result).toBe('loaded')
})
