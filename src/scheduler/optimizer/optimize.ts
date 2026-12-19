import type { ReviewLog } from '@/db/types'
import { t } from '@/lib/i18n'
import type { SchedulerConfig } from '@/scheduler/fsrs'
import type { Fit } from './evaluate'
import { minuteOffset } from './history'

/**
 * Fewer answers than this give the trainer too little to go on: it would mostly return
 * the defaults. Anki suggests the same order of magnitude.
 */
export const MIN_REVIEWS = 1000

export interface OptimizeRequest {
  logs: readonly ReviewLog[]
  config: SchedulerConfig
  minuteOffset: number
  threads: number
}

export type OptimizeReply =
  | { type: 'progress'; buffer: ArrayBufferLike; pointer: number }
  | { type: 'checking' }
  | { type: 'done'; weights: number[]; current: Fit; trained: Fit }
  | { type: 'error'; message: string }

export interface OptimizeResult {
  weights: number[]
  /** How well the deck's current settings predict its answers. */
  current: Fit
  /** How well the trained weights do. */
  trained: Fit
}

export type OptimizeStage =
  | { stage: 'starting' }
  | { stage: 'training'; done: number; total: number }
  | { stage: 'checking' }

/**
 * Training needs memory shared between threads, which browsers allow only on a page that is
 * isolated from other sites (the server sends the headers for `/app`).
 */
export const canOptimize = (): boolean =>
  typeof crossOriginIsolated === 'boolean' && crossOriginIsolated

/**
 * Trains FSRS-6 weights on `logs` in a worker and scores them against `config`. Rejects
 * with a message for the user. Abort with `signal` to stop the worker.
 */
export function optimizeWeights({
  logs,
  config,
  rolloverHour,
  onStage,
  signal,
}: {
  logs: readonly ReviewLog[]
  config: SchedulerConfig
  rolloverHour: number
  onStage: (stage: OptimizeStage) => void
  signal?: AbortSignal
}): Promise<OptimizeResult> {
  return new Promise((resolve, reject) => {
    if (!canOptimize()) {
      reject(
        new Error(
          t(
            'เบราว์เซอร์ยังไม่พร้อม รีเฟรชหน้าเว็บแล้วลองอีกครั้ง',
            'Browser is not ready yet. Refresh the page and try again.',
          ),
        ),
      )
      return
    }
    const worker = new Worker(new URL('./optimize.worker.ts', import.meta.url), {
      type: 'module',
    })
    let poll: ReturnType<typeof setInterval> | undefined
    const finish = () => {
      clearInterval(poll)
      worker.terminate()
      signal?.removeEventListener('abort', onAbort)
    }
    const onAbort = () => {
      finish()
      reject(new DOMException(t('หยุดแล้ว', 'Stopped'), 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort)

    worker.addEventListener('message', (event: MessageEvent<OptimizeReply>) => {
      const reply = event.data
      if (reply.type === 'progress') {
        // Two counters the trainer updates in its memory as it goes.
        const read = () => {
          const [done = 0, total = 0] = new Uint32Array(reply.buffer, reply.pointer, 2)
          if (total > 0)
            onStage({ stage: 'training', done: Math.min(done, total), total })
        }
        poll = setInterval(read, 250)
      } else if (reply.type === 'checking') {
        clearInterval(poll)
        onStage({ stage: 'checking' })
      } else if (reply.type === 'done') {
        finish()
        resolve({
          weights: reply.weights,
          current: reply.current,
          trained: reply.trained,
        })
      } else {
        finish()
        reject(new Error(`${t('คำนวณไม่สำเร็จ', 'Calculation failed')}: ${reply.message}`))
      }
    })
    worker.addEventListener('error', () => {
      finish()
      reject(
        new Error(
          t(
            'คำนวณไม่สำเร็จ ลองรีเฟรชหน้าเว็บแล้วลองอีกครั้ง',
            'Calculation failed. Refresh the page and try again.',
          ),
        ),
      )
    })

    onStage({ stage: 'starting' })
    worker.postMessage(
      {
        logs,
        config,
        minuteOffset: minuteOffset(new Date(), rolloverHour),
        threads: Math.max(1, Math.min(navigator.hardwareConcurrency || 2, 8)),
      } satisfies OptimizeRequest,
      [],
    )
  })
}
