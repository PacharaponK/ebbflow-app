import { Download, WifiOff } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { useInstallOffer, useOnline } from '@/lib/pwa'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** Shown when the browser offers to install the app; `compact` is the phone header's icon. */
export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const { t } = useT()
  const { available, install } = useInstallOffer()
  if (!available) return null

  async function handleClick() {
    if (await install()) {
      toast.success(
        t('ติดตั้งแอปแล้ว', 'App installed'),
        t(
          'เปิด Ebbflow จากหน้าจอหลักได้เลย แม้ไม่มีอินเทอร์เน็ต',
          'Open Ebbflow from your home screen anytime, even offline.',
        ),
      )
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      aria-label={compact ? t('ติดตั้งแอป', 'Install app') : undefined}
      title={compact ? t('ติดตั้งแอปบนเครื่องนี้', 'Install app on this device') : undefined}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full transition-colors',
        compact
          ? 'p-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground'
          : 'border border-border bg-background/80 px-3 py-1.5 text-xs leading-4 font-semibold whitespace-nowrap text-foreground hover:border-border-strong hover:bg-secondary',
        focusRing,
      )}
    >
      <Download
        className={cn(compact ? 'size-4' : 'size-3.5', 'shrink-0')}
        aria-hidden="true"
      />
      {!compact && <span>{t('ติดตั้งแอปบนเครื่องนี้', 'Install on this device')}</span>}
    </button>
  )
}

/** A quiet note while there is no connection: everything keeps working on this device. */
export function OfflineNotice() {
  const { t } = useT()
  const online = useOnline()
  return (
    <div aria-live="polite">
      {!online && (
        <p className="flex items-center justify-center gap-2 border-b border-border bg-secondary px-4 py-2 text-center text-sm font-medium text-secondary-foreground">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          <span>
            {t(
              'ไม่ได้เชื่อมต่ออินเทอร์เน็ต · ใช้งานต่อได้ตามปกติ ข้อมูลบันทึกในเครื่องนี้',
              'Offline · You can keep studying; everything is saved on this device.',
            )}
          </span>
        </p>
      )}
    </div>
  )
}
