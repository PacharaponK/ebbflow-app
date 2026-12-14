import { create } from 'zustand'
import { newId } from '@/lib/id'

export type ToastVariant = 'success' | 'info' | 'error'

export interface ToastAction {
  label: string
  onClick: () => void | Promise<void>
}

export interface ToastOptions {
  durationMs?: number
  action?: ToastAction
}

export interface ToastItem {
  id: string
  title: string
  description?: string
  variant: ToastVariant
  durationMs: number
  action?: ToastAction
}

interface TimerState {
  timer: ReturnType<typeof setTimeout> | null
  remainingMs: number
  startedAt: number
}

const DEFAULT_DURATION_MS = 4500
const MAX_TOASTS = 4

const timers = new Map<string, TimerState>()

export const useToastStore = create<{ toasts: ToastItem[] }>(() => ({
  toasts: [],
}))

function clearTimer(id: string) {
  const existing = timers.get(id)
  if (existing) {
    if (existing.timer !== null) clearTimeout(existing.timer)
    timers.delete(id)
  }
}

function scheduleTimer(id: string, durationMs: number) {
  const timer = setTimeout(() => {
    dismissToast(id)
  }, durationMs)
  timers.set(id, {
    timer,
    remainingMs: durationMs,
    startedAt: Date.now(),
  })
}

/** Pauses the auto-dismiss countdown for a toast (e.g., on pointer hover or focus). */
export function pauseToast(id: string) {
  const entry = timers.get(id)
  if (!entry || entry.timer === null) return
  clearTimeout(entry.timer)
  const elapsed = Date.now() - entry.startedAt
  entry.remainingMs = Math.max(0, entry.remainingMs - elapsed)
  entry.timer = null
}

/** Resumes a paused auto-dismiss countdown for a toast. */
export function resumeToast(id: string) {
  const entry = timers.get(id)
  if (!entry || entry.timer !== null) return
  if (entry.remainingMs <= 0) {
    dismissToast(id)
    return
  }
  entry.startedAt = Date.now()
  entry.timer = setTimeout(() => {
    dismissToast(id)
  }, entry.remainingMs)
}

/** Dismisses a single active toast by ID and clears its auto-dismiss timer. */
export function dismissToast(id: string) {
  clearTimer(id)
  useToastStore.setState((state) => ({
    toasts: state.toasts.filter((item) => item.id !== id),
  }))
}

/** Clears all active toasts and timers (useful for test isolation). */
export function clearToasts() {
  for (const entry of timers.values()) {
    if (entry.timer !== null) clearTimeout(entry.timer)
  }
  timers.clear()
  useToastStore.setState({ toasts: [] })
}

function resolveOptions(durationOrOptions?: number | ToastOptions): {
  durationMs: number
  action?: ToastAction
} {
  if (typeof durationOrOptions === 'number') {
    return { durationMs: durationOrOptions }
  }
  return {
    durationMs: durationOrOptions?.durationMs ?? DEFAULT_DURATION_MS,
    ...(durationOrOptions?.action ? { action: durationOrOptions.action } : {}),
  }
}

function pushToast(
  variant: ToastVariant,
  title: string,
  description?: string,
  durationOrOptions?: number | ToastOptions,
): string {
  const { durationMs, action } = resolveOptions(durationOrOptions)
  const id = newId()
  const nextToast: ToastItem = {
    id,
    title,
    ...(description ? { description } : {}),
    variant,
    durationMs,
    ...(action ? { action } : {}),
  }

  useToastStore.setState((state) => {
    const overflow = state.toasts.length + 1 - MAX_TOASTS
    const evicted = overflow > 0 ? state.toasts.slice(0, overflow) : []
    for (const old of evicted) clearTimer(old.id)
    const retained = overflow > 0 ? state.toasts.slice(overflow) : state.toasts
    return { toasts: [...retained, nextToast] }
  })

  if (durationMs > 0) {
    scheduleTimer(id, durationMs)
  }

  return id
}

/** Imperative toast helpers for surfacing significant user actions. */
export const toast = {
  success(
    title: string,
    description?: string,
    durationOrOptions?: number | ToastOptions,
  ) {
    return pushToast('success', title, description, durationOrOptions)
  },
  info(title: string, description?: string, durationOrOptions?: number | ToastOptions) {
    return pushToast('info', title, description, durationOrOptions)
  },
  error(title: string, description?: string, durationOrOptions?: number | ToastOptions) {
    return pushToast('error', title, description, durationOrOptions)
  },
}
