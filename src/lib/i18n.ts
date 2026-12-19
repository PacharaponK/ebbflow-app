import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import { create } from 'zustand'

export type Locale = 'th' | 'en'

export const DEFAULT_LOCALE: Locale = 'th'
export const LOCALES: readonly Locale[] = ['th', 'en']
export const LOCALE_KEY = 'ebbflow.locale'

export function isLocale(value: unknown): value is Locale {
  return value === 'th' || value === 'en'
}

export function localeFromPath(pathname: string): Locale {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'th'
}

/** Maps a base marketing path ("/" or "/how-fsrs-works") to its Thai or English URL. */
export function marketingPath(basePath: '/' | '/how-fsrs-works', locale: Locale): string {
  if (locale === 'th') return basePath
  return basePath === '/' ? '/en' : `/en${basePath}`
}

/** Switches any marketing pathname between its Thai and English counterpart. */
export function swapMarketingPath(pathname: string, target: Locale): string {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/how-fsrs-works' || clean === '/en/how-fsrs-works') {
    return marketingPath('/how-fsrs-works', target)
  }
  return marketingPath('/', target)
}

export function readLocalePreference(): Locale {
  if (typeof localStorage === 'undefined') return DEFAULT_LOCALE
  try {
    const saved = localStorage.getItem(LOCALE_KEY)
    return isLocale(saved) ? saved : DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

export function applyDocumentLang(locale: Locale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

export const useLocaleStore = create<{ locale: Locale }>(() => ({
  locale: DEFAULT_LOCALE,
}))

/** Current active locale for non-React modules (repositories, formatters, importers). */
export function getLocale(): Locale {
  return useLocaleStore.getState().locale
}

/** Updates the active locale, persists it on this device, and updates <html lang>. */
export function setLocale(next: Locale): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_KEY, next)
    }
  } catch {
    // Storage can be unavailable (private mode); the choice still applies for this visit.
  }
  useLocaleStore.setState({ locale: next })
  applyDocumentLang(next)
}

/** Resets in-memory locale (for test isolation). */
export function resetLocale(next: Locale = DEFAULT_LOCALE): void {
  useLocaleStore.setState({ locale: next })
  applyDocumentLang(next)
}

/**
 * Route-pinned locale for prerendered public marketing pages (/ vs /en).
 * When null (inside /app or standalone tests), `useLocale()` uses the user's preference.
 */
export const RouteLocaleContext = createContext<Locale | null>(null)

const noopSubscribe = () => () => {}

/**
 * Returns the active locale safely across SSR/prerendering and client hydration:
 * - On public marketing routes (/ vs /en): returns the URL's locale immediately.
 * - Inside /app: matches the prerendered default ('th') during hydration, then reflects
 *   the saved/selected locale.
 */
export function useLocale(): Locale {
  const routeLocale = useContext(RouteLocaleContext)
  const storeLocale = useLocaleStore((state) => state.locale)
  const hydrating = useSyncExternalStore(
    noopSubscribe,
    () => false,
    () => true,
  )
  if (routeLocale) return routeLocale
  return hydrating ? DEFAULT_LOCALE : storeLocale
}

/** Hydrates the saved locale from localStorage once on the client and syncs <html lang>. */
export function useSyncSavedLocale(routeLocale: Locale | null): void {
  const storeLocale = useLocaleStore((state) => state.locale)

  useEffect(() => {
    if (routeLocale) {
      applyDocumentLang(routeLocale)
      return
    }
    const saved = readLocalePreference()
    if (saved !== useLocaleStore.getState().locale) {
      useLocaleStore.setState({ locale: saved })
    }
    applyDocumentLang(saved)
  }, [routeLocale])

  useEffect(() => {
    if (!routeLocale) {
      applyDocumentLang(storeLocale)
    }
  }, [routeLocale, storeLocale])
}

/** Picks the Thai or English value for a given locale. */
export function tx<T>(locale: Locale, th: T, en: T): T {
  return locale === 'en' ? en : th
}

/** Translates a string using the current active locale (or an explicit locale). */
export function t(th: string, en: string, locale: Locale = getLocale()): string {
  return locale === 'en' ? en : th
}

/** React hook returning the active locale and concise translation helpers. */
export function useT() {
  const locale = useLocale()
  return {
    locale,
    isEn: locale === 'en',
    t: (th: string, en: string) => (locale === 'en' ? en : th),
    tx: <T>(th: T, en: T) => (locale === 'en' ? en : th),
  }
}

export function intlLocale(locale: Locale = getLocale()): string {
  return locale === 'en' ? 'en-US' : 'th-TH'
}
