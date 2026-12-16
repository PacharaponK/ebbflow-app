import { formatSteps, parseSteps } from '@/scheduler/steps'

describe('parseSteps', () => {
  it('reads steps separated by spaces or commas', () => {
    expect(parseSteps('1m 10m')).toEqual(['1m', '10m'])
    expect(parseSteps(' 1M, 1h,1.5d ')).toEqual(['1m', '1h', '1.5d'])
    expect(parseSteps('')).toEqual([])
  })

  it('rejects anything else', () => {
    expect(parseSteps('10')).toBeNull()
    expect(parseSteps('0m')).toBeNull()
    expect(parseSteps('1w')).toBeNull()
    expect(parseSteps('1m ten')).toBeNull()
  })

  it('formats steps for the input', () => {
    expect(formatSteps(['1m', '10m'])).toBe('1m 10m')
  })
})
