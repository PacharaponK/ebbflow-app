import { getLocale, type Locale } from './i18n'

export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS

/**
 * Start of the learning day containing `now`: the most recent `rolloverHour` o'clock in
 * local time. Reviewing at 1 AM still counts toward the previous day.
 */
export function learningDayStart(now: number, rolloverHour: number): number {
  const start = new Date(now)
  start.setHours(rolloverHour, 0, 0, 0)
  if (start.getTime() > now) start.setDate(start.getDate() - 1)
  return start.getTime()
}

/** Start of the following learning day; calendar-aware, so DST days stay correct. */
export function nextLearningDayStart(dayStart: number): number {
  const next = new Date(dayStart)
  next.setDate(next.getDate() + 1)
  return next.getTime()
}

/** Short label for an interval, as shown on the answer buttons: "10 นาที" / "10m", "3 วัน" / "3d". */
export function formatInterval(ms: number, locale: Locale = getLocale()): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE_MS))
  if (minutes < 60) return locale === 'en' ? `${minutes}m` : `${minutes} นาที`
  const hours = Math.round(ms / HOUR_MS)
  if (hours < 24) return locale === 'en' ? `${hours}h` : `${hours} ชม.`
  const days = Math.round(ms / DAY_MS)
  if (days < 30) return locale === 'en' ? `${days}d` : `${days} วัน`
  if (days < 365) {
    const months = trimmed(days / 30)
    return locale === 'en' ? `${months}mo` : `${months} เดือน`
  }
  const years = trimmed(days / 365)
  return locale === 'en' ? `${years}y` : `${years} ปี`
}

/** How long something took: "1 ชม. 5 นาที" / "1h 5m", "45 วินาที" / "45s". */
export function formatDuration(ms: number, locale: Locale = getLocale()): string {
  const minutes = Math.round(ms / MINUTE_MS)
  if (ms < MINUTE_MS) {
    const secs = Math.round(ms / 1000)
    return locale === 'en' ? `${secs}s` : `${secs} วินาที`
  }
  if (minutes < 60) return locale === 'en' ? `${minutes}m` : `${minutes} นาที`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (locale === 'en') return `${hours}h${rest ? ` ${rest}m` : ''}`
  return `${hours} ชม.${rest ? ` ${rest} นาที` : ''}`
}

function trimmed(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}
