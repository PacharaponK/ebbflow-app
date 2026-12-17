/// <reference lib="webworker" />
// Plans a reschedule off the page's thread: replaying every answer can take seconds.

import type { Card, ReviewLog } from '@/db/types'
import { createScheduler, type SchedulerConfig } from '@/scheduler/fsrs'
import { planReschedule, type ReschedulePlan } from './reschedule'

declare const self: DedicatedWorkerGlobalScope

export interface PlanRequest {
  cards: readonly Card[]
  logs: readonly ReviewLog[]
  config: SchedulerConfig
}

export type PlanReply = { ok: ReschedulePlan } | { error: string }

self.addEventListener('message', async (event: MessageEvent<PlanRequest>) => {
  const { cards, logs, config } = event.data
  let reply: PlanReply
  try {
    reply = { ok: planReschedule(cards, logs, await createScheduler(config)) }
  } catch (error) {
    reply = { error: error instanceof Error ? error.message : String(error) }
  }
  self.postMessage(reply, [])
})
