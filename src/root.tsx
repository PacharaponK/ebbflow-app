import { type ReactNode, useEffect } from 'react'
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from 'react-router'
import googleSansLatinUrl from '@fontsource-variable/google-sans/files/google-sans-latin-wght-normal.woff2?url'
import newsreaderLatinUrl from '@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2?url'
import { BrandMark } from '@/components/BrandMark'
import { Toaster } from '@/components/Toaster'
import { registerServiceWorker } from '@/lib/pwa'
import { SITE } from '@/lib/site'
import { THEME_BOOT_SCRIPT } from '@/lib/theme'
import type { Route } from './+types/root'
import './index.css'

export const links: Route.LinksFunction = () => [
  // Preload the two fonts every page paints first (body + serif headings) to cut font-swap shift.
  {
    rel: 'preload',
    href: newsreaderLatinUrl,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'preload',
    href: googleSansLatinUrl,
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
  return (
    // The boot script may add the `dark` class before React hydrates.
    <html lang="th" suppressHydrationWarning>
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
  return (
    <div className="flex min-h-svh items-center justify-center" aria-busy="true">
      <title>{SITE.name}</title>
      <meta name="robots" content="noindex" />
      <BrandMark className="h-7 w-10 animate-pulse" />
      <span className="sr-only">กำลังโหลด Ebbflow</span>
    </div>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'เกิดข้อผิดพลาด'
  let details = 'เกิดข้อผิดพลาดที่ไม่คาดคิด ลองรีโหลดหน้าเว็บอีกครั้ง'
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? 'ไม่พบหน้านี้' : `ข้อผิดพลาด ${error.status}`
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
