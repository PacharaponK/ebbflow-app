import type { Step } from '@/db/types'

const STEP = /^(\d+(?:\.\d+)?)([mhd])$/

/**
 * Reads learning steps as typed: "1m 10m", "1m, 1h, 1d". Returns null when any part is not
 * a positive number followed by m (minutes), h (hours) or d (days).
 */
export function parseSteps(input: string): Step[] | null {
  const parts = input
    .trim()
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
  const steps: Step[] = []
  for (const part of parts) {
    const match = STEP.exec(part)
    if (!match || Number(match[1]) <= 0) return null
    steps.push(`${Number(match[1])}${match[2] as 'm' | 'h' | 'd'}`)
  }
  return steps
}

export function formatSteps(steps: readonly Step[]): string {
  return steps.join(' ')
}
