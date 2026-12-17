import { useEffectEvent, useEffect, useState, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { enableSync, synchronize } from '@/lib/sync'
import { fieldClass, secondaryButton, primaryButton } from './styles'

interface Account {
  user: { id: string; email: string } | null
  providers: string[]
}
async function request(path: string, body?: object) {
  const response = await fetch('/api/' + path, {
    cache: 'no-store',
    ...(body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok)
    throw new Error(
      response.status === 413
        ? 'ไฟล์ใหญ่เกินขนาดที่ซิงก์ได้'
        : response.status === 401
          ? 'กรุณาเข้าสู่ระบบอีกครั้ง'
          : 'ทำรายการไม่สำเร็จ กรุณาลองใหม่',
    )
  return response.json()
}

export default function SyncPanel() {
  const [account, setAccount] = useState<Account>()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef<HTMLDetailsElement>(null)
  const state = useLiveQuery(() => db.syncState.get('local'), [])
  const user = account?.user
  const active = state?.enabled && state.owner === user?.id
  const running = useRef(Promise.resolve())

  function run(work: () => Promise<void>) {
    running.current = running.current.then(async () => {
      setBusy(true)
      setStatus('')
      try {
        await work()
      } catch (error) {
        setStatus(
          !navigator.onLine
            ? 'ออฟไลน์ รอเชื่อมต่อใหม่'
            : error instanceof TypeError
              ? 'เชื่อมต่อไม่ได้ ลองอีกครั้ง'
              : error instanceof Error
                ? error.message
                : 'เกิดข้อผิดพลาด',
        )
      } finally {
        setBusy(false)
      }
    })
  }

  async function refresh() {
    const info: Account = await request('account')
    setAccount(info)
    const local = await db.syncState.get('local')
    if (!local?.enabled) return
    const owner = info.user?.id
    if (local.owner !== owner || !owner) throw new Error('กรุณาเข้าสู่ระบบด้วยบัญชีเดิม')
    setStatus('กำลังซิงก์…')
    await navigator.locks.request('ebbflow-sync', () =>
      synchronize(db, owner, (cursor, changes) =>
        request('sync', { account: owner, cursor, changes }),
      ),
    )
    setStatus('ซิงก์แล้ว ' + new Date().toLocaleTimeString('th-TH'))
  }

  const update = useEffectEvent(() => run(refresh))
  useEffect(() => {
    if (location.hash === '#sync' && panel.current) panel.current.open = true
    update()
    window.addEventListener('online', update)
    window.addEventListener('ebbflow:review-complete', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('ebbflow:review-complete', update)
    }
  }, [])

  const callbackURL = '/app#sync'
  return (
    <details
      ref={panel}
      id="sync"
      className="mx-auto w-full max-w-4xl px-6 pt-3 text-sm sm:px-10"
    >
      <summary className="cursor-pointer text-right font-medium">
        บัญชีและซิงก์ <output>{status}</output>
      </summary>
      <fieldset
        aria-label="จัดการบัญชีและซิงก์"
        disabled={busy}
        className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4"
      >
        {user ? (
          <>
            <p className="w-full break-all">
              {user.email} · {active ? 'เปิดซิงก์แล้ว' : 'ยังไม่ได้ซิงก์'}
            </p>
            {!active && (
              <p>
                เปิดซิงก์เพื่อรวมการ์ด ไฟล์ และประวัติในเครื่องกับบัญชีนี้ สำรองข้อมูลก่อน
                ซิงก์ได้หนึ่งบัญชีต่อโปรไฟล์เบราว์เซอร์ ออกจากระบบแล้วข้อมูลยังอยู่ในเครื่อง
              </p>
            )}
            <button
              className={primaryButton}
              onClick={() =>
                run(async () => {
                  if (!active) await enableSync(db, user.id)
                  await refresh()
                })
              }
            >
              {active ? 'ซิงก์ตอนนี้' : 'เปิดซิงก์และรวมข้อมูล'}
            </button>
            <button
              className={secondaryButton}
              onClick={() =>
                run(async () => {
                  await db.syncState.update('local', { enabled: false })
                  await request('auth/sign-out', {})
                  await refresh()
                })
              }
            >
              ออกจากระบบ
            </button>
          </>
        ) : account ? (
          <>
            {account.providers.length === 0 && <p>ยังไม่ได้ตั้งค่าการเข้าสู่ระบบบนเซิร์ฟเวอร์</p>}
            {account.providers
              .filter((p) => p !== 'email')
              .map((provider) => (
                <button
                  key={provider}
                  className={secondaryButton}
                  onClick={() =>
                    run(async () => {
                      const result = await request('auth/sign-in/social', {
                        provider,
                        callbackURL,
                      })
                      location.assign(result.url)
                    })
                  }
                >
                  เข้าสู่ระบบด้วย {provider === 'google' ? 'Google' : 'GitHub'}
                </button>
              ))}
            {account.providers.includes('email') && (
              <form
                className="flex w-full flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  const email = new FormData(event.currentTarget).get('email')
                  run(async () => {
                    await request('auth/sign-in/magic-link', { email, callbackURL })
                    setStatus('ตรวจสอบลิงก์ในอีเมล')
                  })
                }}
              >
                <input
                  className={fieldClass + ' max-w-xs'}
                  type="email"
                  autoComplete="email"
                  name="email"
                  placeholder="อีเมล"
                  aria-label="อีเมล"
                  required
                />
                <button className={secondaryButton}>ส่งลิงก์เข้าสู่ระบบ</button>
              </form>
            )}
          </>
        ) : (
          <button className={secondaryButton} onClick={() => run(refresh)}>
            ลองอีกครั้ง
          </button>
        )}
      </fieldset>
    </details>
  )
}
