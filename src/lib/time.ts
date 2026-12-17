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

/** Short Thai label for an interval, as shown on the answer buttons: "10 นาที", "3 วัน". */
export function formatInterval(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE_MS))
  if (minutes < 60) return `${minutes} นาที`
  const hours = Math.round(ms / HOUR_MS)
  if (hours < 24) return `${hours} ชม.`
  const days = Math.round(ms / DAY_MS)
  if (days < 30) return `${days} วัน`
  if (days < 365) return `${trimmed(days / 30)} เดือน`
  return `${trimmed(days / 365)} ปี`
}

/** How long something took: "1 ชม. 5 นาที", "45 วินาที". */
export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS)
  if (ms < MINUTE_MS) return `${Math.round(ms / 1000)} วินาที`
  if (minutes < 60) return `${minutes} นาที`
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} ชม.${rest ? ` ${rest} นาที` : ''}`
}

function trimmed(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}
