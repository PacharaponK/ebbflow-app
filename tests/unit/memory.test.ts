import { intervalForRetention, retrievability } from '@/lib/memory'

describe('forgetting curve helpers', () => {
  it('recall is 100% immediately after a review', () => {
    expect(retrievability(0, 10)).toBe(1)
  })

  it('stability is the time for recall to fall to 90%', () => {
    for (const s of [0.5, 2, 10, 365]) {
      expect(retrievability(s, s)).toBeCloseTo(0.9, 6)
      expect(intervalForRetention(s, 0.9)).toBeCloseTo(s, 4)
    }
  })

  it('intervalForRetention inverts the curve', () => {
    for (const r of [0.7, 0.8, 0.85, 0.95, 0.97]) {
      expect(retrievability(intervalForRetention(10, r), 10)).toBeCloseTo(r, 5)
    }
  })

  it('higher desired retention means shorter intervals', () => {
    const intervals = [0.8, 0.85, 0.9, 0.95, 0.97].map((r) => intervalForRetention(10, r))
    expect(intervals).toEqual(intervals.toSorted((a, b) => b - a))
  })
})
