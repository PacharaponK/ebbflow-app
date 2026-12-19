import { useCallback, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import {
  applyTheme,
  isDark,
  readThemePreference,
  THEME_KEY,
  type ThemePreference,
} from '@/lib/theme'

/**
 * The saved light/dark choice, applied to the page and kept in step with the system setting.
 * The app and the public website each use it; both read and save the same choice.
 */
export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const [preference, setPreference] = useState(readThemePreference)
  const hydrating = useSyncExternalStore(
    () => () => {},
    () => false,
    () => true,
  )

  // Before paint: if React rebuilds the page (after a hydration error), <html> loses the
  // `dark` class the boot script set, and this puts it back without a flash of light.
  useLayoutEffect(() => {
    const media =
      typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
    const update = () => applyTheme(isDark(preference))
    update()
    media?.addEventListener('change', update)
    return () => media?.removeEventListener('change', update)
  }, [preference])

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
