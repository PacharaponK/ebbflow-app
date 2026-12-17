/// <reference lib="webworker" />
// Trains FSRS-6 weights on the user's answers with fsrs-browser (the Rust optimiser that
// Anki uses, compiled to WebAssembly), then scores the deck's current settings and the
// trained weights on the same answers. Training blocks this thread; the page reads its
// progress straight from the shared WebAssembly memory.

import init, { Fsrs, initThreadPool, Progress } from 'fsrs-browser'
import type { ReviewLog } from '@/db/types'
import { createScheduler, type SchedulerConfig } from '@/scheduler/fsrs'
import { evaluate } from './evaluate'
import { learningHistories, toTrainingSet } from './history'
import type { OptimizeReply, OptimizeRequest } from './optimize'

declare const self: DedicatedWorkerGlobalScope

// No transfer list: the replies are small, and the progress memory is shared, not moved.
const post = (reply: OptimizeReply) => self.postMessage(reply, [])

/** Four decimals, as Anki shows them: plenty for the model, short in storage. */
const round = (w: number) => Math.round(w * 10_000) / 10_000

self.addEventListener('message', async (event: MessageEvent<OptimizeRequest>) => {
  const { logs, config, minuteOffset, threads } = event.data
  try {
    const histories = learningHistories(logs as ReviewLog[])
    const set = toTrainingSet(histories)

    const wasm = await init()
    await initThreadPool(threads)
    const progress = Progress.new()
    post({ type: 'progress', buffer: wasm.memory.buffer, pointer: progress.pointer() })
    const fsrs = new Fsrs()
    const trained = fsrs.computeParametersAnki(
      minuteOffset,
      set.cids,
      set.eases,
      set.ids,
      set.types,
      progress,
      true,
    )
    fsrs.free()
    const weights = Array.from(trained, round)

    post({ type: 'checking' })
    const candidate: SchedulerConfig = { ...config, fsrsVersion: 'FSRS-6', weights }
    const [now, next] = await Promise.all([
      createScheduler(config),
      createScheduler(candidate),
    ])
    post({
      type: 'done',
      weights,
      current: evaluate(now, histories, minuteOffset),
      trained: evaluate(next, histories, minuteOffset),
    })
  } catch (error) {
    post({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    })
  }
})
