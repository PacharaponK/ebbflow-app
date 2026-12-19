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
import { intlLocale, useT } from '@/lib/i18n'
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

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

type Status =
  | { kind: 'idle' }
  | { kind: 'running'; stage: OptimizeStage }
  | { kind: 'result'; result: OptimizeResult }
  | { kind: 'error'; message: string }

/** Trains FSRS weights on the deck's answers and lets the user switch to them. */
export function OptimizeSection({ deck, config }: { deck: Deck; config: DeckConfig }) {
  const { locale, t } = useT()
  const number = (value: number) => value.toLocaleString(intlLocale(locale))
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
          message:
            error instanceof Error
              ? error.message
              : t('คำนวณไม่สำเร็จ ลองอีกครั้ง', 'Optimisation failed. Please try again.'),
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
        message:
          error instanceof Error
            ? error.message
            : t('บันทึกไม่สำเร็จ ลองอีกครั้ง', 'Could not save weights. Please try again.'),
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
        {t('ปรับ FSRS ให้เข้ากับความจำของคุณ', 'Optimise FSRS for your memory')}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t(
          'ค่าตั้งต้นของ FSRS มาจากคำตอบของผู้คนจำนวนมาก เมื่อคุณตอบการ์ดไปมากพอ FSRS เรียนรู้จากคำตอบของคุณเองได้ เพื่อทำนายให้แม่นขึ้นว่าคุณจะลืมเมื่อไร ทุกอย่างคำนวณในเครื่องนี้',
          'FSRS defaults are trained on millions of reviews. Once you have enough history, FSRS can learn from your own answers to predict forgetting more accurately — everything runs locally in your browser.',
        )}
      </p>
      {config.fsrsVersion === 'FSRS-7' && (
        <p className="text-sm">
          {t(
            'การใช้ค่าที่ฝึกใหม่จะเปลี่ยนสำรับนี้เป็น FSRS-6 เพราะตัวฝึกยังไม่รองรับ FSRS-7',
            'Applying trained weights switches this deck to FSRS-6 because the in-browser trainer does not yet support FSRS-7.',
          )}
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{t('ตอนนี้ใช้', 'Currently using')}</dt>
        <dd>
          {tuned
            ? t('ค่าที่ปรับจากคำตอบของคุณ', 'Trained from your reviews')
            : t(`ค่าตั้งต้นของ ${config.fsrsVersion}`, `${config.fsrsVersion} defaults`)}
        </dd>
        <dt className="text-muted-foreground">{t('คำตอบที่ใช้ได้', 'Usable reviews')}</dt>
        <dd>
          {logs === undefined ? '…' : t(`${number(usable)} ครั้ง`, number(usable))}{' '}
          <span className="text-muted-foreground">
            {t('จากสำรับนี้และสำรับย่อย', 'from this deck and subdecks')}
          </span>
        </dd>
      </dl>

      {logs !== undefined && !enough && (
        <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          {t(
            `ต้องมีอย่างน้อย ${number(MIN_REVIEWS)} ครั้ง ตอบอีก ${number(MIN_REVIEWS - usable)} ครั้งแล้วกลับมาลองใหม่`,
            `Needs at least ${number(MIN_REVIEWS)} reviews. Complete ${number(MIN_REVIEWS - usable)} more and come back.`,
          )}
        </p>
      )}
      {enough && !canOptimize() && (
        <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          {t(
            'เบราว์เซอร์ยังไม่พร้อมคำนวณ รีเฟรชหน้าเว็บแล้วลองอีกครั้ง',
            'Browser is not ready to optimise yet. Refresh the page and try again.',
          )}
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
            {status.kind === 'result'
              ? t('คำนวณอีกครั้ง', 'Optimise again')
              : t('คำนวณจากคำตอบของฉัน', 'Optimise from my reviews')}
          </button>
          <span className="flex-1" />
          {tuned && (
            <button
              type="button"
              className={ghostButton}
              disabled={busy}
              onClick={() =>
                void save(null, t('กลับไปใช้ค่าตั้งต้นแล้ว', 'Restored default weights'))
              }
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t('กลับไปใช้ค่าตั้งต้น', 'Restore defaults')}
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
          onApply={() =>
            void save(status.result.weights, t('ใช้ค่าใหม่แล้ว', 'Applied trained weights'))
          }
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
  const { t } = useT()
  const fraction = stage.stage === 'training' ? stage.done / stage.total : null
  const label =
    stage.stage === 'checking'
      ? t('กำลังเทียบกับค่าที่ใช้อยู่…', 'Comparing with current weights…')
      : fraction === null
        ? t('กำลังเตรียม…', 'Preparing…')
        : t(
            `กำลังเรียนรู้จากคำตอบ… ${Math.round(fraction * 100)}%`,
            `Learning from reviews… ${Math.round(fraction * 100)}%`,
          )
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex min-w-48 flex-1 flex-col gap-1.5">
        <output className="block text-sm">{label}</output>
        <progress
          className="h-2 w-full overflow-hidden rounded-full accent-primary"
          aria-label={t('ความคืบหน้า', 'Progress')}
          max={1}
          value={fraction ?? undefined}
        />
      </div>
      <button type="button" className={ghostButton} onClick={onStop}>
        {t('หยุด', 'Stop')}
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
  const { locale, t } = useT()
  const number = (value: number) => value.toLocaleString(intlLocale(locale))
  const { current, trained } = result
  const better = trained.count > 0 && trained.logLoss < current.logLoss
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-background/50 p-4">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="mb-2 text-left text-sm text-muted-foreground">
          {t(
            `ความแม่นในการทำนาย จาก ${number(trained.count)} คำตอบ ยิ่งสูงยิ่งดี`,
            `Prediction score across ${number(trained.count)} reviews (higher is better)`,
          )}
        </caption>
        <tbody>
          <tr className="border-b border-border">
            <th scope="row" className="py-2 pr-4 font-normal">
              {t('ค่าที่ใช้อยู่', 'Current weights')}
            </th>
            <td className="py-2 text-right font-semibold tabular-nums">
              {percent(predictionScore(current))}
            </td>
          </tr>
          <tr>
            <th scope="row" className="py-2 pr-4 font-normal">
              {t('ค่าใหม่', 'New weights')}
            </th>
            <td className="py-2 text-right font-semibold tabular-nums">
              {percent(predictionScore(trained))}
            </td>
          </tr>
        </tbody>
      </table>
      {better ? (
        <>
          <p className="text-sm font-medium">
            {t(
              'ค่าใหม่ทำนายความจำของคุณได้แม่นกว่า',
              'The new weights predict your memory more accurately.',
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={primaryButton}
              disabled={busy}
              onClick={onApply}
            >
              {t('ใช้ค่าใหม่', 'Apply new weights')}
            </button>
            <button type="button" className={secondaryButton} onClick={onDismiss}>
              {t('ไม่ใช้', 'Dismiss')}
            </button>
          </div>
        </>
      ) : (
        <p className="text-sm font-medium">
          {t(
            'ค่าที่ใช้อยู่ทำนายได้ดีอยู่แล้ว ไม่ต้องเปลี่ยน',
            'Your current weights already predict just as well — no change needed.',
          )}
        </p>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
          {t(
            `ดูค่าทั้ง ${result.weights.length} ตัว`,
            `Show all ${result.weights.length} weights`,
          )}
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
  const { locale, t } = useT()
  const number = (value: number) => value.toLocaleString(intlLocale(locale))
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
        message:
          error instanceof Error
            ? error.message
            : t('คำนวณไม่สำเร็จ ลองอีกครั้ง', 'Calculation failed. Please try again.'),
      })
    }
  }

  async function undo(changes: RescheduleChange[], appliedAt: number) {
    try {
      const restored = await undoReschedule(changes, appliedAt)
      setStatus({ kind: 'idle' })
      toast.success(
        t(
          `เลิกทำแล้ว คืนวันทบทวนเดิม ${number(restored)} ใบ`,
          `Undone — restored ${number(restored)} cards`,
        ),
      )
    } catch {
      toast.error(t('เลิกทำไม่สำเร็จ ลองอีกครั้ง', 'Could not undo. Please try again.'))
    }
  }

  async function apply(plan: ReschedulePlan) {
    setStatus({ kind: 'applying' })
    try {
      const appliedAt = await applyReschedule(plan.changes)
      setStatus({ kind: 'done', changes: plan.changes, appliedAt })
      toast.success(
        t(
          `จัดตารางใหม่แล้ว ${number(plan.changes.length)} ใบ`,
          `Rescheduled ${number(plan.changes.length)} cards`,
        ),
        undefined,
        {
          action: {
            label: t('เลิกทำ', 'Undo'),
            onClick: () => undo(plan.changes, appliedAt),
          },
        },
      )
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : t('บันทึกไม่สำเร็จ ลองอีกครั้ง', 'Could not save changes. Please try again.'),
      })
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className="mt-2 flex flex-col gap-3 border-t border-border pt-6"
    >
      <h3 id={titleId} className="font-semibold">
        {t('จัดตารางการ์ดใหม่', 'Reschedule cards')}
      </h3>
      <p className="text-sm text-muted-foreground">
        {justApplied
          ? t(
              'ใช้ค่าใหม่แล้ว การ์ดที่เรียนไปแล้วจะใช้ค่าใหม่ตั้งแต่ครั้งถัดไปที่ตอบ หรือจัดวันทบทวนใหม่ทั้งหมดตอนนี้เลยก็ได้',
              'New weights are active. Studied cards will use them on their next review, or you can reschedule all cards right now.',
            )
          : t(
              'คำนวณวันทบทวนของการ์ดที่เรียนไปแล้วใหม่ตามการตั้งค่าตอนนี้ เหมือนใช้ค่านี้มาตั้งแต่แรก เหมาะหลังเปลี่ยนค่า FSRS หรือเป้าหมายการจำ',
              'Recompute due dates for studied cards using the current settings, as if they had been used from the start. Useful after changing FSRS weights or desired retention.',
            )}
      </p>

      {status.kind === 'preview' ? (
        status.plan.changes.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-medium">
              {t(
                'การ์ดทุกใบตรงกับการตั้งค่าตอนนี้แล้ว',
                'All cards already match the current settings.',
              )}
            </p>
            <button
              type="button"
              className={ghostButton}
              onClick={() => setStatus({ kind: 'idle' })}
            >
              {t('ปิด', 'Close')}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background/50 p-4">
            <p className="text-sm font-medium">
              {t(
                `การ์ด ${number(status.plan.changes.length)} ใบจะได้วันทบทวนใหม่`,
                `${number(status.plan.changes.length)} cards will receive updated due dates`,
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {t(
                `ถึงกำหนดภายในวันนี้ ${number(status.due.after)} ใบ (ตอนนี้ ${number(status.due.before)} ใบ)`,
                `${number(status.due.after)} due today (currently ${number(status.due.before)})`,
              )}
              {status.plan.skipped > 0 &&
                t(
                  ` · ${number(status.plan.skipped)} ใบคงเดิม เพราะไม่มีประวัติการตอบตั้งแต่เริ่มเรียน`,
                  ` · ${number(status.plan.skipped)} unchanged due to incomplete history`,
                )}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={primaryButton}
                onClick={() => void apply(status.plan)}
              >
                {t('จัดตารางใหม่', 'Reschedule')}
              </button>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => setStatus({ kind: 'idle' })}
              >
                {t('ยกเลิก', 'Cancel')}
              </button>
            </div>
          </div>
        )
      ) : status.kind === 'done' ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium">
            {t(
              `จัดตารางใหม่แล้ว ${number(status.changes.length)} ใบ`,
              `Rescheduled ${number(status.changes.length)} cards`,
            )}
          </p>
          <button
            type="button"
            className={ghostButton}
            onClick={() => void undo(status.changes, status.appliedAt)}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {t('เลิกทำ', 'Undo')}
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
              ? t('กำลังคำนวณ…', 'Calculating…')
              : status.kind === 'applying'
                ? t('กำลังบันทึก…', 'Saving…')
                : t('ดูผลก่อนจัด', 'Preview reschedule')}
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
