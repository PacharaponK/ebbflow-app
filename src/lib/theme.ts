/**
 * Light and dark mode for the app (`/app/*`). The public website keeps its light palette.
 * The choice is saved on this device; "system" follows the operating system setting.
 */
import { SITE } from '@/lib/site'

export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_KEY = 'ebbflow.theme'

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark']

export function readThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function systemPrefersDark(): boolean {
  return (
    typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
  )
}

export function isDark(preference: ThemePreference): boolean {
  return preference === 'dark' || (preference === 'system' && systemPrefersDark())
}

/** Puts the app in light or dark mode: the `dark` class, native controls and the browser bar. */
export function applyTheme(dark: boolean): void {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? SITE.themeColor.dark : SITE.themeColor.light)
}

/**
 * Runs in <head> before the page is drawn, so an /app page opens in the right mode without a
 * flash of the light theme. Keep in step with `readThemePreference` and `applyTheme`.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{if(!/^\\/app(\\/|$)/.test(location.pathname))return;var p=localStorage.getItem('${THEME_KEY}');var d=p==='dark'||(p!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);if(!d)return;var r=document.documentElement;r.classList.add('dark');r.style.colorScheme='dark';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','${SITE.themeColor.dark}')}catch(e){}})()`
