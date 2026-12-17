import { useSyncExternalStore } from 'react'

/**
 * Offline use and installing the app: registers the service worker (scripts/sw.js, built
 * into /sw.js), keeps the browser's install offer for the install button, and tracks
 * whether there is a connection.
 */

/** Chromium's install offer; not in TypeScript's DOM types. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let installOffer: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

if (typeof window !== 'undefined') {
  // Listen from the moment this module loads: the offer can come before React renders.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installOffer = event as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    installOffer = null
    notify()
  })
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
}

function register() {
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // Without it the app still works online; nothing to tell the user.
  })
}

/** Registers the service worker in the built app (never in development). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

/** Whether the browser offers to install the app, and a way to accept. */
export function useInstallOffer(): {
  available: boolean
  install: () => Promise<boolean>
} {
  const available = useSyncExternalStore(
    subscribe,
    () => installOffer !== null,
    () => false,
  )
  return { available, install: installApp }
}

async function installApp(): Promise<boolean> {
  const offer = installOffer
  if (!offer) return false
  await offer.prompt()
  const { outcome } = await offer.userChoice
  // An offer can be used once; the browser sends a new one if the user said no.
  installOffer = null
  notify()
  return outcome === 'accepted'
}

/** False while the device has no connection. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )
}
