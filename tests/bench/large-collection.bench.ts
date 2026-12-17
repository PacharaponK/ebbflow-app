// The review queue and the stats page's figures on 10,000 and 50,000 cards, with a year of
// answers each (about 104,000 and 519,000). Run with `npm run bench` (about 3 minutes).
//
// For comparing a change with the code before it. Vitest's module loader reads each
// imported name through a getter, which in these loops makes the times about 1.5 to 2 times
// what the browser takes. The browser's own timings, with the database and the budgets,
// are in tests/e2e/performance.spec.ts.

import type { Card } from '@/db/types'
import { memorySpread, pageFigures } from '@/lib/stats'
import { learningDayStart } from '@/lib/time'
import { DEFAULT_DECK_CONFIG, DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import { createScheduler } from '@/scheduler/fsrs'
import { buildQueue } from '@/scheduler/queue'
import { largeCollection } from '../support/large-collection'

for (const size of [10_000, 50_000]) {
  test(`${size.toLocaleString('en')} cards`, { timeout: 300_000 }, async ({ bench }) => {
    const now = Date.now()
    const { cards, logs } = await largeCollection({ cards: size })
    const scheduler = await createScheduler(DEFAULT_DECK_CONFIG)
    const recall = (card: Card) => scheduler.retrievability(card, now)
    const dayStart = learningDayStart(now, DEFAULT_ROLLOVER_HOUR)
    const todayLogs = logs.filter((log) => log.reviewedAt >= dayStart)

    await bench.compare(
      bench('build the review queue', () => {
        buildQueue({ cards, todayLogs, limits: DEFAULT_DECK_CONFIG, now })
      }),
      bench('stats page figures, 30 days', () => {
        pageFigures(cards, logs, now, 30, DEFAULT_ROLLOVER_HOUR)
      }),
      bench('stats page figures, 1 year', () => {
        pageFigures(cards, logs, now, 365, DEFAULT_ROLLOVER_HOUR)
      }),
      bench('memory spread', () => {
        memorySpread(cards, recall)
      }),
    )
  })
}
