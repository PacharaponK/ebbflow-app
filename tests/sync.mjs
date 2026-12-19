// Run only against the disposable Compose setup in server/README.md.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const origin = 'http://localhost:44173'
const inbox = 'http://localhost:44825/api/v1/'
const browser = await chromium.launch()
const errors = []
const email = 'sync-' + Date.now() + '@example.test'
async function login(address) {
  const page = await browser.newPage({ baseURL: origin })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/app#sync')
  await page.getByLabel('อีเมล', { exact: true }).fill(address)
  await page.getByRole('button', { name: 'ส่งลิงก์เข้าสู่ระบบ' }).click()
  await page.getByText('ตรวจสอบลิงก์ในอีเมล').waitFor()
  const { messages } = await (await fetch(inbox + 'messages')).json()
  const message = messages.find((item) => item.To.some((to) => to.Address === address))
  const mail = await (await fetch(inbox + 'message/' + message.ID)).json()
  const url = new URL(mail.Text.match(/http[^\s]+/)[0])
  assert.equal(url.origin, origin)
  await page.goto(url.href)
  await page.getByRole('button', { name: 'เปิดซิงก์และรวมข้อมูล' }).click()
  await page.getByText(/^ซิงก์แล้ว/).waitFor()
  return page
}
async function manual(page) {
  const done = page.waitForResponse((r) => r.url() === origin + '/api/sync' && r.ok())
  await page.getByRole('button', { name: 'ซิงก์ตอนนี้' }).click()
  await done
  await page.getByText(/^ซิงก์แล้ว/).waitFor()
}
async function logs(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open('ebbflow')
      req.onsuccess = () => resolve(req.result)
    })
    return new Promise((resolve) => {
      const req = db.transaction('reviewLogs').objectStore('reviewLogs').getAllKeys()
      req.onsuccess = () => {
        db.close()
        resolve(req.result)
      }
    })
  })
}
try {
  const a = await login(email)
  const { providers } = await (await a.request.get('/api/account')).json()
  for (const provider of providers.filter((p) => p !== 'email')) {
    const auth = await a.request.post('/api/auth/sign-in/social', {
      headers: { origin },
      data: { provider, callbackURL: '/app#sync', disableRedirect: true },
    })
    const target = new URL((await auth.json()).url)
    assert.equal(
      target.hostname,
      provider === 'google' ? 'accounts.google.com' : 'github.com',
    )
    assert.equal(
      target.searchParams.get('redirect_uri'),
      origin + '/api/auth/callback/' + provider,
    )
  }
  const b = await login(email)
  await a.goto('/app/starter-decks')
  await a
    .getByRole('listitem', { name: /รู้จัก Ebbflow/ })
    .getByRole('button', { name: 'เพิ่มและเริ่มทบทวน' })
    .click()
  await a.getByTestId('card-prompt').waitFor()
  await a.context().setOffline(true)
  await a.getByRole('button', { name: /^แสดงคำตอบ/ }).click()
  await a.getByRole('button', { name: /^ง่าย/ }).click()
  await a.getByRole('button', { name: /^แสดงคำตอบ/ }).waitFor()
  const ids = await logs(a)
  assert.equal(ids.length, 1)
  const uploaded = a.waitForResponse((r) => r.url() === origin + '/api/sync' && r.ok())
  await a.context().setOffline(false)
  await uploaded
  await a.getByText(/^ซิงก์แล้ว/).waitFor({ state: 'attached' })
  await manual(b)
  await manual(b)
  assert.deepEqual(await logs(b), ids)
  const other = await login('other-' + email)
  assert.deepEqual(await logs(other), [])
  const { user } = await (await a.request.get('/api/account')).json()
  const malformed = await a.request.post('/api/sync', {
    headers: { origin },
    data: {
      account: user.id,
      cursor: '0',
      changes: [{ kind: 'cards', payload: { id: 'bad', updatedAt: 1 } }],
    },
  })
  assert.equal(malformed.status(), 400)
  const forged = await other.request.post('/api/sync', {
    headers: { origin },
    data: { account: user.id, cursor: '0', changes: [] },
  })
  assert.equal(forged.status(), 403)
  assert.deepEqual(errors, [])
  console.log('Offline review, reconnect, repeated pull and account isolation passed')
} finally {
  await browser.close()
}
