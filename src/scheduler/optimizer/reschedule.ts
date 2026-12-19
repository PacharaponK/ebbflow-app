import { type Card, CardState, type ReviewLog } from '@/db/types'
import { t } from '@/lib/i18n'
import { newCardMemory } from '@/scheduler/defaults'
import type { SchedulerConfig } from '@/scheduler/fsrs'
import type { Scheduler } from '@/scheduler/types'
import { learningHistories } from './history'
import type { PlanReply, PlanRequest } from './reschedule.worker'

export interface RescheduleChange {
  before: Card
  after: Card
}

export interface ReschedulePlan {
  changes: RescheduleChange[]
  /** Cards studied, but whose answers cannot be replayed: left as they are. */
  skipped: number
}

/**
 * Works out each card's memory and next due date as if `scheduler` had scheduled it from
 * its first answer: its answers are replayed from a new card. Only cards whose recorded
 * answers lead to where they stand now are changed; a card imported with its memory, or
 * reset to new since, is left alone. Pure.
 */
export function planReschedule(
  cards: readonly Card[],
  logs: readonly ReviewLog[],
  scheduler: Scheduler,
): ReschedulePlan {
  const histories = new Map(
    learningHistories(logs).map((history) => [history[0]!.cardId, history]),
  )
  const changes: RescheduleChange[] = []
  let skipped = 0
  for (const card of cards) {
    if (card.state === CardState.New || card.deletedAt !== undefined) continue
    const history = histories.get(card.id)
    if (!history || history.at(-1)!.reviewedAt !== card.lastReview) {
      skipped++
      continue
    }
    // From a clean new card: the scheduler keeps fields its model lacks, such as an old
    // FSRS-7 fast stability when replaying with FSRS-6.
    let replayed: Card = { ...card, ...newCardMemory(card.createdAt), reps: 0, lapses: 0 }
    delete replayed.stabilityFast
    for (const log of history) {
      replayed = scheduler.review(replayed, log.rating, log.reviewedAt).card
    }
    const after: Card = { ...card, ...memoryOf(replayed) }
    // FSRS-6 has no fast stability: a card moved to it drops its FSRS-7 value.
    if (replayed.stabilityFast === undefined) delete after.stabilityFast
    if (!sameMemory(card, after)) changes.push({ before: card, after })
  }
  return { changes, skipped }
}

/** The fields rescheduling changes: the memory, due date and counts. */
function memoryOf(card: Card): Partial<Card> {
  return {
    due: card.due,
    lastReview: card.lastReview,
    stability: card.stability,
    difficulty: card.difficulty,
    state: card.state,
    scheduleStatus: card.scheduleStatus,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep,
    reps: card.reps,
    lapses: card.lapses,
    ...(card.stabilityFast === undefined ? {} : { stabilityFast: card.stabilityFast }),
  }
}

function sameMemory(a: Card, b: Card): boolean {
  return (
    a.due === b.due &&
    a.stability === b.stability &&
    a.difficulty === b.difficulty &&
    a.state === b.state &&
    a.scheduledDays === b.scheduledDays &&
    a.learningStep === b.learningStep &&
    a.stabilityFast === b.stabilityFast
  )
}

/** Cards due by `dayEnd` (not new, not suspended), before and after the plan. */
export function dueBy(
  plan: ReschedulePlan,
  cards: readonly Card[],
  dayEnd: number,
): { before: number; after: number } {
  const after = new Map(plan.changes.map((change) => [change.after.id, change.after]))
  const isDue = (card: Card) =>
    card.state !== CardState.New &&
    !card.suspended &&
    card.deletedAt === undefined &&
    card.due < dayEnd
  return {
    before: cards.filter(isDue).length,
    after: cards.filter((card) => isDue(after.get(card.id) ?? card)).length,
  }
}

/** Runs `planReschedule` in a worker. Rejects with a message for the user. */
export function planRescheduleInWorker(
  cards: readonly Card[],
  logs: readonly ReviewLog[],
  config: SchedulerConfig,
): Promise<ReschedulePlan> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./reschedule.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.addEventListener('message', (event: MessageEvent<PlanReply>) => {
      worker.terminate()
      if ('ok' in event.data) resolve(event.data.ok)
      else
        reject(
          new Error(`${t('คำนวณไม่สำเร็จ', 'Calculation failed')}: ${event.data.error}`),
        )
    })
    worker.addEventListener('error', () => {
      worker.terminate()
      reject(
        new Error(
          t(
            'คำนวณไม่สำเร็จ ลองรีเฟรชหน้าเว็บแล้วลองอีกครั้ง',
            'Calculation failed. Refresh the page and try again.',
          ),
        ),
      )
    })
    worker.postMessage({ cards, logs, config } satisfies PlanRequest, [])
  })
}
