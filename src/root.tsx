import { type ReactNode, useEffect } from 'react'
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from 'react-router'
import thaiUrl from '@fontsource-variable/google-sans/files/google-sans-thai-wght-normal.woff2?url'
import { BrandMark } from '@/components/BrandMark'
import { Toaster } from '@/components/Toaster'
import { localeFromPath, useT } from '@/lib/i18n'
import { registerServiceWorker } from '@/lib/pwa'
import { SITE } from '@/lib/site'
import { THEME_BOOT_SCRIPT } from '@/lib/theme'
import type { Route } from './+types/root'
import stylesheet from './index.css?url'

export const links: Route.LinksFunction = () => [
  { rel: 'preload', as: 'style', href: stylesheet, fetchPriority: 'high' },
  { rel: 'stylesheet', href: stylesheet },
  // The first heading on both the site and the app is in Thai.
  {
    rel: 'preload',
    href: thaiUrl,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  { rel: 'icon', href: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' },
  { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
  { rel: 'manifest', href: '/manifest.webmanifest' },
]

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const lang = localeFromPath(pathname)

  return (
    // The boot script may add the `dark` class before React hydrates.
    <html lang={lang} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Light by default; the app switches to dark (src/lib/theme.ts) when chosen. */}
        <meta name="theme-color" content={SITE.themeColor.light} />
        <meta name="color-scheme" content="light" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  useEffect(registerServiceWorker, [])
  return (
    <>
      <Outlet />
      <Toaster />
    </>
  )
}

/** Rendered into __spa-fallback.html: what /app shows while the bundle loads. */
export function HydrateFallback() {
  const { t } = useT()
  return (
    <div className="flex min-h-svh items-center justify-center" aria-busy="true">
      <title>{SITE.name}</title>
      <meta name="robots" content="noindex" />
      <BrandMark className="h-7 w-10 animate-pulse" />
      <span className="sr-only">{t('กำลังโหลด Ebbflow', 'Loading Ebbflow')}</span>
    </div>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const { t } = useT()
  let message = t('เกิดข้อผิดพลาด', 'Something went wrong')
  let details = t(
    'เกิดข้อผิดพลาดที่ไม่คาดคิด ลองรีโหลดหน้าเว็บอีกครั้ง',
    'An unexpected error occurred. Try reloading the page.',
  )
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message =
      error.status === 404
        ? t('ไม่พบหน้านี้', 'Page not found')
        : t(`ข้อผิดพลาด ${error.status}`, `Error ${error.status}`)
    details = error.statusText || details
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message
    stack = error.stack
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-4 px-6 py-16">
      <title>{`${message} · ${SITE.name}`}</title>
      <meta name="robots" content="noindex" />
      <h1 className="font-serif text-3xl">{message}</h1>
      <p className="text-muted-foreground">{details}</p>
      {stack && (
        <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-xs">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  )
}
