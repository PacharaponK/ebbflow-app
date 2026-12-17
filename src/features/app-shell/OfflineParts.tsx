import { Download, WifiOff } from 'lucide-react'
import { useInstallOffer, useOnline } from '@/lib/pwa'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** Shown when the browser offers to install the app; `compact` is the phone header's icon. */
export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const { available, install } = useInstallOffer()
  if (!available) return null

  async function handleClick() {
    if (await install()) {
      toast.success('ติดตั้งแอปแล้ว', 'เปิด Ebbflow จากหน้าจอหลักได้เลย แม้ไม่มีอินเทอร์เน็ต')
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      aria-label={compact ? 'ติดตั้งแอป' : undefined}
      title={compact ? 'ติดตั้งแอปบนเครื่องนี้' : undefined}
      className={cn(
        'inline-flex items-center gap-2 rounded-full text-sm font-medium transition-colors',
        compact
          ? 'p-2 text-muted-foreground hover:bg-secondary hover:text-foreground'
          : 'bg-secondary px-3 py-2 text-secondary-foreground hover:bg-secondary/80',
        focusRing,
      )}
    >
      <Download className="size-4" aria-hidden="true" />
      {!compact && <span>ติดตั้งแอปบนเครื่องนี้</span>}
    </button>
  )
}

/** A quiet note while there is no connection: everything keeps working on this device. */
export function OfflineNotice() {
  const online = useOnline()
  return (
    <div aria-live="polite">
      {!online && (
        <p className="flex items-center justify-center gap-2 border-b border-border bg-secondary px-4 py-2 text-center text-sm font-medium text-secondary-foreground">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          <span>ไม่ได้เชื่อมต่ออินเทอร์เน็ต · ใช้งานต่อได้ตามปกติ ข้อมูลบันทึกในเครื่องนี้</span>
        </p>
      )}
    </div>
  )
}
