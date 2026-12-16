import { Monitor, Moon, Sun } from 'lucide-react'
import { THEME_PREFERENCES, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'

const OPTIONS: Record<ThemePreference, { label: string; icon: typeof Sun }> = {
  system: { label: 'ตามระบบ', icon: Monitor },
  light: { label: 'สว่าง', icon: Sun },
  dark: { label: 'มืด', icon: Moon },
}

const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** Three-way switch for the sidebar: follow the system, light, or dark. */
export function ThemeSwitcher({
  value,
  onChange,
}: {
  value: ThemePreference
  onChange: (next: ThemePreference) => void
}) {
  return (
    <fieldset className="flex flex-col gap-1.5 px-1">
      <legend className="mb-1.5 px-2 text-xs font-semibold text-muted-foreground">
        ธีม
      </legend>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1">
        {THEME_PREFERENCES.map((option) => {
          const { label, icon: Icon } = OPTIONS[option]
          const active = value === option
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors',
                focusRing,
                active
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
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
  const next = THEME_PREFERENCES[(THEME_PREFERENCES.indexOf(value) + 1) % 3] ?? 'system'
  const { label, icon: Icon } = OPTIONS[value]
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      aria-label={`ธีม: ${label} (กดเพื่อเปลี่ยนเป็น${OPTIONS[next].label})`}
      title={`ธีม: ${label}`}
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
