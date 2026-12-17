/**
 * Timings the app records with the browser's User Timing API, named `ebbflow:…`. They show
 * in the browser's performance tools, and the speed tests (tests/e2e/performance.spec.ts)
 * read them. Recording one costs about a microsecond.
 */

export function measure(name: string, start: number, end = performance.now()): void {
  try {
    performance.measure(`ebbflow:${name}`, { start, end })
  } catch {
    // An environment without User Timing (some test setups): the timing is just not kept.
  }
}

/** Runs `run` and records how long it took. */
export function timed<T>(name: string, run: () => T): T {
  const start = performance.now()
  const result = run()
  measure(name, start)
  return result
}

/** Waits for `run` and records how long it took, whether it succeeds or fails. */
export async function timedAsync<T>(name: string, run: () => Promise<T>): Promise<T> {
  const start = performance.now()
  try {
    return await run()
  } finally {
    measure(name, start)
  }
}
