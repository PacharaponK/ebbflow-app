import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { AppLayout } from '@/features/app-shell/AppLayout'
import {
  applyTheme,
  isDark,
  readThemePreference,
  THEME_BOOT_SCRIPT,
  THEME_KEY,
} from '@/lib/theme'

/** A stand-in for the operating system's dark-mode setting, which can change while open. */
function fakeSystemTheme(initiallyDark: boolean) {
  let dark = initiallyDark
  const listeners = new Set<() => void>()
  const query = {
    get matches() {
      return dark
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      listeners.delete(listener),
  }
  vi.stubGlobal('matchMedia', () => query)
  return {
    set(next: boolean) {
      dark = next
      for (const listener of listeners) listener()
    },
  }
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/app']}>
      <Routes>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<h1>หน้าแรก</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function runBootScript(path: string) {
  window.history.replaceState(null, '', path)
  // oxlint-disable-next-line no-new-func -- runs the same text the page puts in <head>
  new Function(THEME_BOOT_SCRIPT)()
}

const html = document.documentElement

beforeEach(() => {
  localStorage.clear()
  applyTheme(false)
})

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('theme preference', () => {
  it('follows the system unless light or dark was chosen', () => {
    expect(readThemePreference()).toBe('system')
    localStorage.setItem(THEME_KEY, 'dark')
    expect(readThemePreference()).toBe('dark')
    localStorage.setItem(THEME_KEY, 'purple')
    expect(readThemePreference()).toBe('system')
  })

  it('works out dark mode from the choice and the system setting', () => {
    fakeSystemTheme(true)
    expect(isDark('system')).toBe(true)
    expect(isDark('light')).toBe(false)
    fakeSystemTheme(false)
    expect(isDark('system')).toBe(false)
    expect(isDark('dark')).toBe(true)
  })
})

describe('theme boot script', () => {
  it('opens every page in dark mode before React starts', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    for (const path of ['/app/decks', '/', '/how-fsrs-works']) {
      applyTheme(false)
      runBootScript(path)
      expect(html).toHaveClass('dark')
      expect(html.style.colorScheme).toBe('dark')
    }
  })

  it('keeps light when light was chosen, whatever the system says', () => {
    fakeSystemTheme(true)
    localStorage.setItem(THEME_KEY, 'light')
    runBootScript('/')
    expect(html).not.toHaveClass('dark')
  })

  it('follows the system when nothing was chosen', () => {
    fakeSystemTheme(true)
    runBootScript('/app')
    expect(html).toHaveClass('dark')
  })
})

describe('theme switcher', () => {
  it('saves the choice and switches the page', async () => {
    const user = userEvent.setup()
    fakeSystemTheme(false)
    renderApp()

    const theme = screen.getByRole('group', { name: 'ธีม' })
    const darkButton = screen.getByRole('button', { name: 'มืด' })
    expect(theme).toContainElement(darkButton)
    expect(screen.getByRole('button', { name: 'ตามระบบ' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(darkButton)
    expect(darkButton).toHaveAttribute('aria-pressed', 'true')
    expect(html).toHaveClass('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'สว่าง' }))
    expect(html).not.toHaveClass('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
  })

  it('follows the system setting as it changes', () => {
    const system = fakeSystemTheme(false)
    renderApp()
    expect(html).not.toHaveClass('dark')
    act(() => system.set(true))
    expect(html).toHaveClass('dark')
  })

  it('cycles through the choices from the phone top bar', async () => {
    const user = userEvent.setup()
    fakeSystemTheme(false)
    renderApp()

    await user.click(
      screen.getByRole('button', { name: 'ธีม: ตามระบบ (กดเพื่อเปลี่ยนเป็นสว่าง)' }),
    )
    await user.click(screen.getByRole('button', { name: 'ธีม: สว่าง (กดเพื่อเปลี่ยนเป็นมืด)' }))
    expect(html).toHaveClass('dark')
    expect(
      screen.getByRole('button', { name: 'ธีม: มืด (กดเพื่อเปลี่ยนเป็นตามระบบ)' }),
    ).toBeVisible()
  })

  it('stays dark when leaving the app for the website', async () => {
    localStorage.setItem(THEME_KEY, 'dark')
    const { unmount } = renderApp()
    expect(html).toHaveClass('dark')
    unmount()
    expect(html).toHaveClass('dark')
  })
})
