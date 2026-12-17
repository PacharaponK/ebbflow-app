import { useLiveQuery } from 'dexie-react-hooks'
import { RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { db } from '@/db/db'
import {
  applyReschedule,
  listDecks,
  saveDeckWeights,
  undoReschedule,
} from '@/db/repositories'
import type { Card, Deck, DeckConfig, ReviewLog } from '@/db/types'
import {
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { subtreeIds } from '@/lib/deck-tree'
import { learningDayStart, nextLearningDayStart } from '@/lib/time'
import { toast } from '@/lib/toast'
import { DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import { predictionScore } from '@/scheduler/optimizer/evaluate'
import { countReviews, learningHistories } from '@/scheduler/optimizer/history'
import {
  canOptimize,
  MIN_REVIEWS,
  optimizeWeights,
  type OptimizeResult,
  type OptimizeStage,
} from '@/scheduler/optimizer/optimize'
import {
  dueBy,
  planRescheduleInWorker,
  type RescheduleChange,
  type ReschedulePlan,
} from '@/scheduler/optimizer/reschedule'

/**
 * The cards now in this deck and the decks inside it, with their answers. Read-only.
 * `scheduled` are the ones that follow this deck's settings (a deck inside may have its own).
 */
async function loadDeckHistory(deck: Deck): Promise<{
  logs: ReviewLog[]
  scheduled: Card[]
}> {
  const decks = await listDecks()
  const ids = subtreeIds(decks, deck.id)
  const sameSettings = new Set(
    decks
      .filter((d) => ids.includes(d.id) && d.configId === deck.configId)
      .map((d) => d.id),
  )
  const cards = (await db.cards.where('deckId').anyOf(ids).toArray()).filter(
    (card) => card.deletedAt === undefined,
  )
  const logs = await db.reviewLogs
    .where('cardId')
    .anyOf(cards.map((card) => card.id))
    .toArray()
  return { logs, scheduled: cards.filter((card) => sameSettings.has(card.deckId)) }
}

const number = (value: number) => value.toLocaleString('th-TH')
const percent = (value: number) => `${(value * 100).toFixed(1)}%`

type Status =
  | { kind: 'idle' }
  | { kind: 'running'; stage: OptimizeStage }
  | { kind: 'result'; result: OptimizeResult }
  | { kind: 'error'; message: string }

/** Trains FSRS weights on the deck's answers and lets the user switch to them. */
export function OptimizeSection({ deck, config }: { deck: Deck; config: DeckConfig }) {
  const titleId = useId()
  const history = useLiveQuery(() => loadDeckHistory(deck), [deck])
  const logs = history?.logs
  const usable = useMemo(() => (logs ? countReviews(learningHistories(logs)) : 0), [logs])
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [busy, setBusy] = useState(false)
  const [justApplied, setJustApplied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  const tuned = config.weights !== null && config.fsrsVersion === 'FSRS-6'

  async function run() {
    if (!logs) return
    const controller = new AbortController()
    abortRef.current = controller
    setStatus({ kind: 'running', stage: { stage: 'starting' } })
    try {
      const result = await optimizeWeights({
        logs,
        config,
        rolloverHour: DEFAULT_ROLLOVER_HOUR,
        onStage: (stage) => setStatus({ kind: 'running', stage }),
        signal: controller.signal,
      })
      setStatus({ kind: 'result', result })
    } catch (error) {
      if (controller.signal.aborted) setStatus({ kind: 'idle' })
      else
        setStatus({
          kind: 'error',
          message: error instanceof Error ? error.message : 'คำนวณไม่สำเร็จ ลองอีกครั้ง',
        })
    } finally {
      abortRef.current = null
    }
  }

  async function save(weights: readonly number[] | null, done: string) {
    setBusy(true)
    try {
      await saveDeckWeights(deck.id, weights)
      toast.success(done)
      setStatus({ kind: 'idle' })
      setJustApplied(weights !== null)
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ ลองอีกครั้ง',
      })
    } finally {
      setBusy(false)
    }
  }

  const running = status.kind === 'running'
  const enough = usable >= MIN_REVIEWS

  return (
    <section
      aria-labelledby={titleId}
      className={`${panelClass} mt-8 flex flex-col gap-4`}
    >
      <h2 id={titleId} className="font-display text-xl font-bold tracking-tight">
        ปรับ FSRS ให้เข้ากับความจำของคุณ
      </h2>
      <p className="text-sm text-muted-foreground">
        ค่าตั้งต้นของ FSRS มาจากคำตอบของผู้คนจำนวนมาก เมื่อคุณตอบการ์ดไปมากพอ FSRS
        เรียนรู้จากคำตอบของคุณเองได้ เพื่อทำนายให้แม่นขึ้นว่าคุณจะลืมเมื่อไร ทุกอย่างคำนวณในเครื่องนี้
      </p>
      {config.fsrsVersion === 'FSRS-7' && (
        <p className="text-sm">
          การใช้ค่าที่ฝึกใหม่จะเปลี่ยนสำรับนี้เป็น FSRS-6 เพราะตัวฝึกยังไม่รองรับ FSRS-7
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">ตอนนี้ใช้</dt>
        <dd>{tuned ? 'ค่าที่ปรับจากคำตอบของคุณ' : `ค่าตั้งต้นของ ${config.fsrsVersion}`}</dd>
        <dt className="text-muted-foreground">คำตอบที่ใช้ได้</dt>
        <dd>
          {logs === undefined ? '…' : `${number(usable)} ครั้ง`}{' '}
          <span className="text-muted-foreground">จากสำรับนี้และสำรับย่อย</span>
        </dd>
      </dl>

      {logs !== undefined && !enough && (
        <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          ต้องมีอย่างน้อย {number(MIN_REVIEWS)} ครั้ง ตอบอีก {number(MIN_REVIEWS - usable)}{' '}
          ครั้งแล้วกลับมาลองใหม่
        </p>
      )}
      {enough && !canOptimize() && (
        <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          เบราว์เซอร์ยังไม่พร้อมคำนวณ รีเฟรชหน้าเว็บแล้วลองอีกครั้ง
        </p>
      )}

      {running ? (
        <Progress stage={status.stage} onStop={() => abortRef.current?.abort()} />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={
              status.kind === 'result' || tuned ? secondaryButton : primaryButton
            }
            disabled={!enough || !canOptimize() || busy}
            onClick={() => void run()}
          >
            <Sparkles className="size-4" aria-hidden="true" />
            {status.kind === 'result' ? 'คำนวณอีกครั้ง' : 'คำนวณจากคำตอบของฉัน'}
          </button>
          <span className="flex-1" />
          {tuned && (
            <button
              type="button"
              className={ghostButton}
              disabled={busy}
              onClick={() => void save(null, 'กลับไปใช้ค่าตั้งต้นแล้ว')}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              กลับไปใช้ค่าตั้งต้น
            </button>
          )}
        </div>
      )}

      {status.kind === 'error' && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {status.message}
        </p>
      )}

      {status.kind === 'result' && (
        <Result
          result={status.result}
          busy={busy}
          onApply={() => void save(status.result.weights, 'ใช้ค่าใหม่แล้ว')}
          onDismiss={() => setStatus({ kind: 'idle' })}
        />
      )}

      {history && (
        <RescheduleBlock
          cards={history.scheduled}
          logs={history.logs}
          config={config}
          justApplied={justApplied}
        />
      )}
    </section>
  )
}

function Progress({ stage, onStop }: { stage: OptimizeStage; onStop: () => void }) {
  const fraction = stage.stage === 'training' ? stage.done / stage.total : null
  const label =
    stage.stage === 'checking'
      ? 'กำลังเทียบกับค่าที่ใช้อยู่…'
      : fraction === null
        ? 'กำลังเตรียม…'
        : `กำลังเรียนรู้จากคำตอบ… ${Math.round(fraction * 100)}%`
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex min-w-48 flex-1 flex-col gap-1.5">
        <output className="block text-sm">{label}</output>
        <progress
          className="h-2 w-full overflow-hidden rounded-full accent-primary"
          aria-label="ความคืบหน้า"
          max={1}
          value={fraction ?? undefined}
        />
      </div>
      <button type="button" className={ghostButton} onClick={onStop}>
        หยุด
      </button>
    </div>
  )
}

function Result({
  result,
  busy,
  onApply,
  onDismiss,
}: {
  result: OptimizeResult
  busy: boolean
  onApply: () => void
  onDismiss: () => void
}) {
  const { current, trained } = result
  const better = trained.count > 0 && trained.logLoss < current.logLoss
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-background/50 p-4">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="mb-2 text-left text-sm text-muted-foreground">
          ความแม่นในการทำนาย จาก {number(trained.count)} คำตอบ ยิ่งสูงยิ่งดี
        </caption>
        <tbody>
          <tr className="border-b border-border">
            <th scope="row" className="py-2 pr-4 font-normal">
              ค่าที่ใช้อยู่
            </th>
            <td className="py-2 text-right font-semibold tabular-nums">
              {percent(predictionScore(current))}
            </td>
          </tr>
          <tr>
            <th scope="row" className="py-2 pr-4 font-normal">
              ค่าใหม่
            </th>
            <td className="py-2 text-right font-semibold tabular-nums">
              {percent(predictionScore(trained))}
            </td>
          </tr>
        </tbody>
      </table>
      {better ? (
        <>
          <p className="text-sm font-medium">ค่าใหม่ทำนายความจำของคุณได้แม่นกว่า</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={primaryButton}
              disabled={busy}
              onClick={onApply}
            >
              ใช้ค่าใหม่
            </button>
            <button type="button" className={secondaryButton} onClick={onDismiss}>
              ไม่ใช้
            </button>
          </div>
        </>
      ) : (
        <p className="text-sm font-medium">ค่าที่ใช้อยู่ทำนายได้ดีอยู่แล้ว ไม่ต้องเปลี่ยน</p>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
          ดูค่าทั้ง {result.weights.length} ตัว
        </summary>
        <p className="mt-2 font-mono text-xs break-words text-muted-foreground">
          {result.weights.join(', ')}
        </p>
      </details>
    </div>
  )
}

type RescheduleStatus =
  | { kind: 'idle' }
  | { kind: 'planning' }
  | { kind: 'preview'; plan: ReschedulePlan; due: { before: number; after: number } }
  | { kind: 'applying' }
  | { kind: 'done'; changes: RescheduleChange[]; appliedAt: number }
  | { kind: 'error'; message: string }

/** Recomputes the cards' memory and due dates under the current settings, with undo. */
function RescheduleBlock({
  cards,
  logs,
  config,
  justApplied,
}: {
  cards: readonly Card[]
  logs: readonly ReviewLog[]
  config: DeckConfig
  justApplied: boolean
}) {
  const titleId = useId()
  const [status, setStatus] = useState<RescheduleStatus>({ kind: 'idle' })
  const studied = cards.some((card) => card.lastReview !== null)

  async function preview() {
    setStatus({ kind: 'planning' })
    try {
      const plan = await planRescheduleInWorker(cards, logs, config)
      const dayEnd = nextLearningDayStart(
        learningDayStart(Date.now(), DEFAULT_ROLLOVER_HOUR),
      )
      setStatus({ kind: 'preview', plan, due: dueBy(plan, cards, dayEnd) })
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof Error ? error.message : 'คำนวณไม่สำเร็จ ลองอีกครั้ง',
      })
    }
  }

  async function undo(changes: RescheduleChange[], appliedAt: number) {
    try {
      const restored = await undoReschedule(changes, appliedAt)
      setStatus({ kind: 'idle' })
      toast.success(`เลิกทำแล้ว คืนวันทบทวนเดิม ${number(restored)} ใบ`)
    } catch {
      toast.error('เลิกทำไม่สำเร็จ ลองอีกครั้ง')
    }
  }

  async function apply(plan: ReschedulePlan) {
    setStatus({ kind: 'applying' })
    try {
      const appliedAt = await applyReschedule(plan.changes)
      setStatus({ kind: 'done', changes: plan.changes, appliedAt })
      toast.success(`จัดตารางใหม่แล้ว ${number(plan.changes.length)} ใบ`, undefined, {
        action: { label: 'เลิกทำ', onClick: () => undo(plan.changes, appliedAt) },
      })
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ ลองอีกครั้ง',
      })
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className="mt-2 flex flex-col gap-3 border-t border-border pt-6"
    >
      <h3 id={titleId} className="font-semibold">
        จัดตารางการ์ดใหม่
      </h3>
      <p className="text-sm text-muted-foreground">
        {justApplied
          ? 'ใช้ค่าใหม่แล้ว การ์ดที่เรียนไปแล้วจะใช้ค่าใหม่ตั้งแต่ครั้งถัดไปที่ตอบ หรือจัดวันทบทวนใหม่ทั้งหมดตอนนี้เลยก็ได้'
          : 'คำนวณวันทบทวนของการ์ดที่เรียนไปแล้วใหม่ตามการตั้งค่าตอนนี้ เหมือนใช้ค่านี้มาตั้งแต่แรก เหมาะหลังเปลี่ยนค่า FSRS หรือเป้าหมายการจำ'}
      </p>

      {status.kind === 'preview' ? (
        status.plan.changes.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-medium">การ์ดทุกใบตรงกับการตั้งค่าตอนนี้แล้ว</p>
            <button
              type="button"
              className={ghostButton}
              onClick={() => setStatus({ kind: 'idle' })}
            >
              ปิด
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background/50 p-4">
            <p className="text-sm font-medium">
              การ์ด {number(status.plan.changes.length)} ใบจะได้วันทบทวนใหม่
            </p>
            <p className="text-sm text-muted-foreground">
              ถึงกำหนดภายในวันนี้ {number(status.due.after)} ใบ (ตอนนี้{' '}
              {number(status.due.before)} ใบ)
              {status.plan.skipped > 0 &&
                ` · ${number(status.plan.skipped)} ใบคงเดิม เพราะไม่มีประวัติการตอบตั้งแต่เริ่มเรียน`}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={primaryButton}
                onClick={() => void apply(status.plan)}
              >
                จัดตารางใหม่
              </button>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => setStatus({ kind: 'idle' })}
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )
      ) : status.kind === 'done' ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium">
            จัดตารางใหม่แล้ว {number(status.changes.length)} ใบ
          </p>
          <button
            type="button"
            className={ghostButton}
            onClick={() => void undo(status.changes, status.appliedAt)}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            เลิกทำ
          </button>
        </div>
      ) : (
        <div>
          <button
            type="button"
            className={justApplied ? primaryButton : secondaryButton}
            disabled={
              !studied || status.kind === 'planning' || status.kind === 'applying'
            }
            onClick={() => void preview()}
          >
            {status.kind === 'planning'
              ? 'กำลังคำนวณ…'
              : status.kind === 'applying'
                ? 'กำลังบันทึก…'
                : 'ดูผลก่อนจัด'}
          </button>
        </div>
      )}

      {status.kind === 'error' && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {status.message}
        </p>
      )}
    </section>
  )
}
