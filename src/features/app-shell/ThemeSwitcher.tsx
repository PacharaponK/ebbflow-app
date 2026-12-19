import { Monitor, Moon, Sun } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { THEME_PREFERENCES, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'

const ICONS: Record<ThemePreference, typeof Sun> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
}

const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

function useThemeLabels(): Record<ThemePreference, string> {
  const { t } = useT()
  return {
    system: t('ตามระบบ', 'System'),
    light: t('สว่าง', 'Light'),
    dark: t('มืด', 'Dark'),
  }
}

/** Three-way switch for the sidebar: follow the system, light, or dark. */
export function ThemeSwitcher({
  value,
  onChange,
}: {
  value: ThemePreference
  onChange: (next: ThemePreference) => void
}) {
  const { t } = useT()
  const labels = useThemeLabels()

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 pl-1 text-xs font-semibold text-muted-foreground">
        {t('ธีม', 'Theme')}
      </legend>
      <div className="grid grid-cols-3 gap-0.5 rounded-[14px] border border-border bg-card p-1">
        {THEME_PREFERENCES.map((option) => {
          const Icon = ICONS[option]
          const label = labels[option]
          const active = value === option
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1.5 text-[11px] leading-tight font-semibold whitespace-nowrap transition-colors',
                focusRing,
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** One button for the phone top bar: each press moves to the next choice. */
export function ThemeCycleButton({
  value,
  onChange,
  className,
}: {
  value: ThemePreference
  onChange: (next: ThemePreference) => void
  className?: string
}) {
  const { t } = useT()
  const labels = useThemeLabels()
  const next = THEME_PREFERENCES[(THEME_PREFERENCES.indexOf(value) + 1) % 3] ?? 'system'
  const Icon = ICONS[value]
  const label = labels[value]
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      aria-label={t(
        `ธีม: ${label} (กดเพื่อเปลี่ยนเป็น${labels[next]})`,
        `Theme: ${label} (click to switch to ${labels[next]})`,
      )}
      title={t(`ธีม: ${label}`, `Theme: ${label}`)}
      className={cn(
        'rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
        focusRing,
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  )
}
