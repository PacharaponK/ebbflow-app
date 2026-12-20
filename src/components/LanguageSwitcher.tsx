import { Languages } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { type Locale, setLocale, swapMarketingPath, useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

const OPTIONS: { value: Locale; label: string }[] = [
  { value: 'th', label: 'ไทย' },
  { value: 'en', label: 'EN' },
]

function itemClass(active: boolean, variant: 'default' | 'subtle') {
  return cn(
    'inline-flex items-center justify-center rounded-full px-2.5 py-1 text-xs leading-4 font-semibold transition-colors',
    focusRing,
    active
      ? variant === 'subtle'
        ? 'bg-card text-foreground shadow-2xs dark:bg-secondary'
        : 'bg-primary text-primary-foreground'
      : 'text-muted-foreground hover:text-foreground',
  )
}

/**
 * Two-option ไทย / EN switcher.
 * - `mode="app"`: updates the saved app locale immediately on the same URL.
 * - `mode="route"`: renders real links to the counterpart public URL (/ ↔ /en) and saves
 *   the preference on click so opening the app follows the chosen language.
 */
export function LanguageSwitcher({
  mode = 'app',
  variant = 'default',
  className,
}: {
  mode?: 'app' | 'route'
  variant?: 'default' | 'subtle'
  className?: string
}) {
  const locale = useLocale()
  const { pathname, hash } = useLocation()

  const containerClass = cn(
    'inline-grid min-w-0 grid-cols-2 rounded-full border border-border p-0.5',
    variant === 'subtle' ? 'bg-background/80' : 'bg-card',
    className,
  )

  if (mode === 'route') {
    return (
      <fieldset
        aria-label={locale === 'en' ? 'Language' : 'ภาษา'}
        className={containerClass}
      >
        {OPTIONS.map((option) => {
          const active = locale === option.value
          return (
            <Link
              key={option.value}
              to={`${swapMarketingPath(pathname, option.value)}${hash}`}
              aria-current={active ? 'page' : undefined}
              lang={option.value}
              onClick={() => setLocale(option.value)}
              className={itemClass(active, variant)}
            >
              {option.label}
            </Link>
          )
        })}
      </fieldset>
    )
  }

  return (
    <fieldset
      aria-label={locale === 'en' ? 'Language' : 'ภาษา'}
      className={containerClass}
    >
      {OPTIONS.map((option) => {
        const active = locale === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            lang={option.value}
            onClick={() => {
              if (!active) setLocale(option.value)
            }}
            className={itemClass(active, variant)}
          >
            {option.label}
          </button>
        )
      })}
    </fieldset>
  )
}

/** Compact one-tap ไทย ↔ EN button for narrow mobile toolbars. */
export function LanguageToggleButton({
  mode = 'app',
  className,
}: {
  mode?: 'app' | 'route'
  className?: string
}) {
  const locale = useLocale()
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const next: Locale = locale === 'en' ? 'th' : 'en'

  function handleToggle() {
    setLocale(next)
    if (mode === 'route') {
      void navigate(`${swapMarketingPath(pathname, next)}${hash}`)
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      lang={next}
      title={next === 'en' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
        focusRing,
        className,
      )}
    >
      <Languages className="size-3.5 max-[359px]:hidden" aria-hidden="true" />
      <span>{next === 'en' ? 'EN' : 'ไทย'}</span>
      <span className="sr-only">
        {next === 'en' ? ' (Switch to English)' : ' (เปลี่ยนเป็นภาษาไทย)'}
      </span>
    </button>
  )
}
