import {
  DAY_MS,
  formatInterval,
  HOUR_MS,
  learningDayStart,
  MINUTE_MS,
  nextLearningDayStart,
} from '@/lib/time'

// Local-time dates, so these hold in any time zone.
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 0, day, hour, minute).getTime()

describe('learning day', () => {
  it('starts at the rollover hour', () => {
    expect(learningDayStart(at(10, 12), 4)).toBe(at(10, 4))
    expect(learningDayStart(at(10, 4), 4)).toBe(at(10, 4))
  })

  it('reviews after midnight but before rollover count toward the previous day', () => {
    expect(learningDayStart(at(10, 1, 30), 4)).toBe(at(9, 4))
  })

  it('the next day starts one calendar day later', () => {
    expect(nextLearningDayStart(at(10, 4))).toBe(at(11, 4))
  })
})

describe('formatInterval', () => {
  it.each([
    [30_000, '1 นาที'],
    [10 * MINUTE_MS, '10 นาที'],
    [59 * MINUTE_MS, '59 นาที'],
    [3 * HOUR_MS, '3 ชม.'],
    [DAY_MS, '1 วัน'],
    [12 * DAY_MS, '12 วัน'],
    [45 * DAY_MS, '1.5 เดือน'],
    [90 * DAY_MS, '3 เดือน'],
    [800 * DAY_MS, '2.2 ปี'],
  ])('%i ms → %s', (ms, label) => {
    expect(formatInterval(ms)).toBe(label)
  })
})
