import { useEffectEvent, useEffect, useState, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { intlLocale, t as tr, useT } from '@/lib/i18n'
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
        ? tr('ไฟล์ใหญ่เกินขนาดที่ซิงก์ได้', 'File exceeds the sync size limit')
        : response.status === 401
          ? tr('กรุณาเข้าสู่ระบบอีกครั้ง', 'Please sign in again')
          : tr('ทำรายการไม่สำเร็จ กรุณาลองใหม่', 'Request failed. Please try again.'),
    )
  return response.json()
}

export default function SyncPanel() {
  const { locale, t } = useT()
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
            ? tr('ออฟไลน์ รอเชื่อมต่อใหม่', 'Offline · waiting to reconnect')
            : error instanceof TypeError
              ? tr('เชื่อมต่อไม่ได้ ลองอีกครั้ง', 'Could not connect. Try again.')
              : error instanceof Error
                ? error.message
                : tr('เกิดข้อผิดพลาด', 'Something went wrong'),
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
    if (local.owner !== owner || !owner)
      throw new Error(tr('กรุณาเข้าสู่ระบบด้วยบัญชีเดิม', 'Please sign in with the same account'))
    setStatus(tr('กำลังซิงก์…', 'Syncing…'))
    await navigator.locks.request('ebbflow-sync', () =>
      synchronize(db, owner, (cursor, changes) =>
        request('sync', { account: owner, cursor, changes }),
      ),
    )
    setStatus(
      `${tr('ซิงก์แล้ว ', 'Synced ')}${new Date().toLocaleTimeString(intlLocale(locale))}`,
    )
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
        {t('บัญชีและซิงก์', 'Account & sync')} <output>{status}</output>
      </summary>
      <fieldset
        aria-label={t('จัดการบัญชีและซิงก์', 'Manage account and sync')}
        disabled={busy}
        className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4"
      >
        {user ? (
          <>
            <p className="w-full break-all">
              {user.email} ·{' '}
              {active
                ? t('เปิดซิงก์แล้ว', 'Sync enabled')
                : t('ยังไม่ได้ซิงก์', 'Not syncing yet')}
            </p>
            {!active && (
              <p>
                {t(
                  'เปิดซิงก์เพื่อรวมการ์ด ไฟล์ และประวัติในเครื่องกับบัญชีนี้ สำรองข้อมูลก่อน ซิงก์ได้หนึ่งบัญชีต่อโปรไฟล์เบราว์เซอร์ ออกจากระบบแล้วข้อมูลยังอยู่ในเครื่อง',
                  'Enable sync to merge your local cards, media, and review history with this account. Export a backup first. Sync supports one account per browser profile; signing out keeps local data on this device.',
                )}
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
              {active
                ? t('ซิงก์ตอนนี้', 'Sync now')
                : t('เปิดซิงก์และรวมข้อมูล', 'Enable sync & merge')}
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
              {t('ออกจากระบบ', 'Sign out')}
            </button>
          </>
        ) : account ? (
          <>
            {account.providers.length === 0 && (
              <p>
                {t(
                  'ยังไม่ได้ตั้งค่าการเข้าสู่ระบบบนเซิร์ฟเวอร์',
                  'No sign-in methods are configured on this server.',
                )}
              </p>
            )}
            {account.providers
              .filter((p) => p !== 'email')
              .map((provider) => {
                const name = provider === 'google' ? 'Google' : 'GitHub'
                return (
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
                    {t(`เข้าสู่ระบบด้วย ${name}`, `Sign in with ${name}`)}
                  </button>
                )
              })}
            {account.providers.includes('email') && (
              <form
                className="flex w-full flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  const email = new FormData(event.currentTarget).get('email')
                  run(async () => {
                    await request('auth/sign-in/magic-link', { email, callbackURL })
                    setStatus(
                      tr('ตรวจสอบลิงก์ในอีเมล', 'Check your email for the sign-in link'),
                    )
                  })
                }}
              >
                <input
                  className={fieldClass + ' max-w-xs'}
                  type="email"
                  autoComplete="email"
                  name="email"
                  placeholder={t('อีเมล', 'Email')}
                  aria-label={t('อีเมล', 'Email')}
                  required
                />
                <button className={secondaryButton}>
                  {t('ส่งลิงก์เข้าสู่ระบบ', 'Send sign-in link')}
                </button>
              </form>
            )}
          </>
        ) : (
          <button className={secondaryButton} onClick={() => run(refresh)}>
            {t('ลองอีกครั้ง', 'Try again')}
          </button>
        )}
      </fieldset>
    </details>
  )
}
