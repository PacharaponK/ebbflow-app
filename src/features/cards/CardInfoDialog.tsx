import { useLiveQuery } from 'dexie-react-hooks'
import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ScrollBox } from '@/components/ScrollBox'
import { db, DEFAULT_CONFIG_ID } from '@/db/db'
import { readDeckConfig } from '@/db/repositories'
import { type Card, CardState, type ID } from '@/db/types'
import { ghostButton } from '@/features/app-shell/styles'
import { cardPreview } from '@/features/browse/browse-data'
import { cardHistory, cardSummary } from '@/lib/card-history'
import { displayDeckName } from '@/lib/deck-tree'
import { difficultyPercent } from '@/lib/stats'
import { DAY_MS, formatDuration, formatInterval } from '@/lib/time'
import { useNow } from '@/lib/use-now'
import { getScheduler } from '@/scheduler/fsrs'
import { KIND_NAMES, RATING_NAMES } from './labels'

const STATE_NAMES: Record<CardState, string> = {
  [CardState.New]: 'ใหม่',
  [CardState.Learning]: 'กำลังเรียน',
  [CardState.Review]: 'ทบทวน',
  [CardState.Relearning]: 'เรียนซ้ำ',
}

const dateTime = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})
const thisYearDateTime = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
/** Leaves out the year for this year's dates, to keep the history narrow. */
const answeredAt = (time: number, now: number) =>
  (new Date(time).getFullYear() === new Date(now).getFullYear()
    ? thisYearDateTime
    : dateTime
  ).format(time)
const dateOnly = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Read-only, so safe in `useLiveQuery`. Null when the card is gone. */
async function loadCardInfo(cardId: ID) {
  const card = await db.cards.get(cardId)
  if (!card) return null
  const [note, deck, logs] = await Promise.all([
    db.notes.get(card.noteId),
    db.decks.get(card.deckId),
    db.reviewLogs.where('cardId').equals(cardId).toArray(),
  ])
  const config = await readDeckConfig(deck?.configId ?? DEFAULT_CONFIG_ID)
  return { card, note, deck, logs, config }
}

/**
 * One card's details and answer history, in a modal dialog. Open while `cardId` is set;
 * Escape, the close button or a click outside call `onClose`.
 */
export function CardInfoDialog({
  cardId,
  onClose,
}: {
  cardId: ID | null
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (cardId !== null && !dialog.open) dialog.showModal()
    if (cardId === null && dialog.open) dialog.close()
  }, [cardId])

  return (
    // A click on the dialog itself, not its content, is a click on the backdrop. The
    // keyboard closes it with Escape, which the browser handles.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      className="m-auto max-h-[min(48rem,calc(100dvh-2rem))] w-[min(44rem,calc(100%-2rem))] overflow-y-auto overscroll-contain rounded-[24px] border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      {cardId !== null && <CardInfo cardId={cardId} titleId={titleId} />}
    </dialog>
  )
}

function CardInfo({ cardId, titleId }: { cardId: ID; titleId: string }) {
  const info = useLiveQuery(() => loadCardInfo(cardId), [cardId])
  const now = useNow(60_000)
  const recall = useRecall(info?.card, info?.config, now)
  const history = useMemo(() => (info ? cardHistory(info.card, info.logs) : []), [info])
  const summary = cardSummary(history)

  const header = (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
      <h2 id={titleId} className="font-display text-xl font-bold tracking-tight">
        ข้อมูลการ์ด
      </h2>
      <button
        type="button"
        className={`${ghostButton} -mr-2 px-2.5`}
        aria-label="ปิด"
        onClick={(event) => event.currentTarget.closest('dialog')?.close()}
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )

  if (info === undefined) {
    return (
      <>
        {header}
        <div aria-busy="true" className="m-6 h-64 animate-pulse rounded-2xl bg-muted">
          <span className="sr-only">กำลังโหลด…</span>
        </div>
      </>
    )
  }
  if (info === null || !info.note) {
    return (
      <>
        {header}
        <p className="px-6 py-8 text-muted-foreground">ไม่พบการ์ดนี้แล้ว</p>
      </>
    )
  }

  const { card, note, deck } = info
  const { question, answer } = cardPreview(note, card)
  const isNew = card.state === CardState.New

  return (
    <>
      {header}
      <div className="flex flex-col gap-6 px-4 py-5 sm:px-6">
        <div>
          <p className="line-clamp-3 font-medium break-words">{question}</p>
          {answer && (
            <p className="mt-0.5 line-clamp-2 text-sm break-words text-muted-foreground">
              {answer}
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {deck ? displayDeckName(deck.name) : ''} · {STATE_NAMES[card.state]}
            {card.suspended && ' · พักไว้'}
          </p>
        </div>

        {isNew ? (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            การ์ดนี้ยังไม่เคยเรียน ค่าความจำจะเริ่มมีหลังตอบครั้งแรก
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Memory
              label="ความเสถียร (S)"
              value={`${formatDays(card.stability)}`}
              note="จนโอกาสจำได้ลดลงเหลือ 90%"
            />
            <Memory
              label="ความยาก (D)"
              value={`${Math.round(difficultyPercent(card.difficulty))}%`}
              note="ยิ่งสูง ความเสถียรยิ่งเพิ่มช้า"
            />
            <Memory
              label="โอกาสจำได้ (R)"
              value={recall === undefined ? '…' : `${Math.round(recall * 100)}%`}
              note="ถ้าทบทวนตอนนี้"
            />
          </div>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr_auto_1fr]">
          <Fact term="เพิ่มเมื่อ">{dateOnly.format(card.createdAt)}</Fact>
          {!isNew && (
            <Fact term="ครบกำหนด">
              {card.suspended ? 'พักไว้' : dateTime.format(card.due)}
            </Fact>
          )}
          {summary.firstReview !== null && (
            <Fact term="ตอบครั้งแรก">{dateOnly.format(summary.firstReview)}</Fact>
          )}
          {summary.lastReview !== null && (
            <Fact term="ตอบล่าสุด">{dateTime.format(summary.lastReview)}</Fact>
          )}
          {!isNew && card.scheduledDays > 0 && (
            <Fact term="ระยะห่าง">{formatInterval(card.scheduledDays * DAY_MS)}</Fact>
          )}
          <Fact term="ตอบไปแล้ว">{summary.answers.toLocaleString('th-TH')} ครั้ง</Fact>
          <Fact term="ลืม">{card.lapses.toLocaleString('th-TH')} ครั้ง</Fact>
          {summary.meanMs !== null && (
            <Fact term="เวลาตอบ">
              เฉลี่ย {formatDuration(summary.meanMs)} · รวม{' '}
              {formatDuration(summary.totalMs)}
            </Fact>
          )}
        </dl>

        <section aria-labelledby={`${titleId}-history`}>
          <h3 id={`${titleId}-history`} className="mb-2 font-semibold">
            ประวัติการตอบ
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">ยังไม่เคยตอบการ์ดนี้</p>
          ) : (
            <ScrollBox>
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <caption className="sr-only">ทุกครั้งที่ตอบการ์ดนี้ ล่าสุดก่อน</caption>
                <thead>
                  <tr className="border-b border-border">
                    <th
                      scope="col"
                      className="px-1.5 py-2 font-semibold whitespace-nowrap sm:px-3"
                    >
                      เมื่อ
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 py-2 font-semibold whitespace-nowrap sm:px-3"
                    >
                      คำตอบ
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 py-2 font-semibold whitespace-nowrap sm:px-3"
                    >
                      ก่อนตอบ
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3"
                    >
                      ระยะห่าง
                    </th>
                    <th
                      scope="col"
                      className="px-1.5 py-2 text-right font-semibold whitespace-nowrap sm:px-3"
                    >
                      เวลาตอบ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(({ log, kind, intervalMs }) => (
                    <tr key={log.id} className="border-b border-border last:border-0">
                      <th
                        scope="row"
                        className="px-1.5 py-1.5 font-normal whitespace-nowrap tabular-nums sm:px-3"
                      >
                        {answeredAt(log.reviewedAt, now)}
                      </th>
                      <td className="px-1.5 py-1.5 whitespace-nowrap sm:px-3">
                        {RATING_NAMES[log.rating]}
                      </td>
                      <td className="px-1.5 py-1.5 whitespace-nowrap sm:px-3">
                        {KIND_NAMES[kind]}
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap tabular-nums sm:px-3">
                        {intervalMs === null ? '–' : formatInterval(intervalMs)}
                      </td>
                      <td className="px-1.5 py-1.5 text-right whitespace-nowrap tabular-nums sm:px-3">
                        {formatDuration(log.durationMs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollBox>
          )}
        </section>
      </div>
    </>
  )
}

/** "12 วัน", "1.5 ปี": stability is in days. */
function formatDays(days: number): string {
  return days < 1 ? 'ไม่ถึง 1 วัน' : formatInterval(days * DAY_MS)
}

function Memory({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border border-border bg-background/50 px-3 py-3 sm:px-4">
      <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
      <p className="text-lg font-semibold sm:text-2xl">{value}</p>
      <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">{note}</p>
    </div>
  )
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="tabular-nums">{children}</dd>
    </>
  )
}

/** The card's chance of recall at `now`, from its deck's scheduler. */
function useRecall(
  card: Card | undefined,
  config: Parameters<typeof getScheduler>[0] | undefined,
  now: number,
): number | undefined {
  const [recall, setRecall] = useState<{ card: Card; now: number; value: number }>()
  useEffect(() => {
    if (!card || !config || card.state === CardState.New) return
    let cancelled = false
    void getScheduler(config).then((scheduler) => {
      if (!cancelled) setRecall({ card, now, value: scheduler.retrievability(card, now) })
    })
    return () => {
      cancelled = true
    }
  }, [card, config, now])
  return recall && recall.card === card && recall.now === now ? recall.value : undefined
}
