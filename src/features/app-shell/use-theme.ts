import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import {
  applyTheme,
  isDark,
  readThemePreference,
  THEME_KEY,
  type ThemePreference,
} from '@/lib/theme'

/**
 * The saved light/dark choice, applied to the page while the app is open. Leaving the app
 * (to the public website) puts the page back in light mode.
 */
export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const [preference, setPreference] = useState(readThemePreference)
  const hydrating = useSyncExternalStore(
    () => () => {},
    () => false,
    () => true,
  )

  useEffect(() => {
    const media =
      typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
    const update = () => applyTheme(isDark(preference))
    update()
    media?.addEventListener('change', update)
    return () => media?.removeEventListener('change', update)
  }, [preference])

  useEffect(() => () => applyTheme(false), [])

  const choose = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      // Storage can be unavailable (private mode); the choice still applies for this visit.
    }
    setPreference(next)
  }, [])

  return [hydrating ? 'system' : preference, choose]
}
