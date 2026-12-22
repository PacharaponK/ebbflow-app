import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useT } from '@/lib/i18n'
import {
  dismissToast,
  pauseToast,
  resumeToast,
  type ToastItem,
  useToastStore,
} from '@/lib/toast'
import { cn } from '@/lib/utils'

const VARIANT_STYLES: Record<
  ToastItem['variant'],
  { iconClass: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    iconClass: 'text-kage-check',
    Icon: CheckCircle2,
  },
  info: {
    iconClass: 'text-kage-blue',
    Icon: Info,
  },
  error: {
    iconClass: 'text-destructive',
    Icon: AlertCircle,
  },
}

function ToastCard({ item }: { item: ToastItem }) {
  const { t } = useT()
  const style = VARIANT_STYLES[item.variant]
  const { Icon } = style

  return (
    <div
      onMouseEnter={() => pauseToast(item.id)}
      onMouseLeave={() => resumeToast(item.id)}
      onFocus={() => pauseToast(item.id)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          resumeToast(item.id)
        }
      }}
      className={cn(
        'animate-section-in pointer-events-auto flex items-start gap-3 rounded-2xl border border-border-strong bg-card px-4 py-3 text-foreground shadow-sm',
        item.variant === 'success' && !item.action && 'max-sm:not-last:hidden',
      )}
    >
      <Icon
        className={cn('mt-0.5 size-4 shrink-0', style.iconClass)}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        )}
        {item.action && (
          <button
            type="button"
            onClick={() => {
              void item.action?.onClick()
              dismissToast(item.id)
            }}
            className="mt-2 inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-secondary-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {item.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => dismissToast(item.id)}
        aria-label={t('ปิดการแจ้งเตือน', 'Dismiss notification')}
        className="-mr-1 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}

/** Fixed toast viewport rendered once at the app root: top on phones so bottom review controls stay clear, bottom-right on larger screens. */
export function Toaster() {
  const { t } = useT()
  const toasts = useToastStore((state) => state.toasts)
  const politeToasts = toasts.filter((item) => item.variant !== 'error')
  const assertiveToasts = toasts.filter((item) => item.variant === 'error')

  return (
    <section
      aria-label={t('การแจ้งเตือน', 'Notifications')}
      className="pointer-events-none fixed top-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 sm:top-auto sm:bottom-4"
    >
      <div aria-live="polite" aria-atomic="false" className="flex flex-col gap-2">
        {politeToasts.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
      <div aria-live="assertive" aria-atomic="false" className="flex flex-col gap-2">
        {assertiveToasts.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  )
}
