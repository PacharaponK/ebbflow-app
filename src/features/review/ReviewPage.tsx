import { ArrowLeft, PartyPopper, Plus, Undo2 } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { Seo } from '@/components/Seo'
import type { Card, Note } from '@/db/types'
import { CardState, Rating } from '@/db/types'
import {
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { DueCounts } from '@/features/decks/DueCounts'
import { formatInterval } from '@/lib/time'
import { cn } from '@/lib/utils'
import { LEARN_AHEAD_MS } from '@/scheduler/defaults'
import { type ReviewSession, useReviewSession } from './use-review-session'

const RATING_BUTTONS = [
  {
    rating: Rating.Again,
    key: '1',
    label: 'อีกครั้ง',
    className: 'border-state-relearn/40 hover:bg-state-relearn/10 text-state-relearn',
  },
  {
    rating: Rating.Hard,
    key: '2',
    label: 'ยาก',
    className: 'border-state-learn/50 hover:bg-state-learn/10 text-[#9A5706]',
  },
  {
    rating: Rating.Good,
    key: '3',
    label: 'ดี',
    className: 'border-state-review/50 hover:bg-state-review/10 text-[#19724B]',
  },
  {
    rating: Rating.Easy,
    key: '4',
    label: 'ง่าย',
    className: 'border-state-new/40 hover:bg-state-new/10 text-state-new',
  },
] as const

const KEY_TO_RATING: Record<string, Rating> = {
  '1': Rating.Again,
  '2': Rating.Hard,
  '3': Rating.Good,
  '4': Rating.Easy,
}

const STATE_LABELS: Record<CardState, string> = {
  [CardState.New]: 'การ์ดใหม่',
  [CardState.Learning]: 'กำลังเรียน',
  [CardState.Review]: 'ทบทวน',
  [CardState.Relearning]: 'เรียนซ้ำ',
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

/** Prompt and answer text for a card: ordinal 0 asks Front, ordinal 1 (reverse) asks Back. */
function cardSides(card: Card, note: Note | undefined) {
  const front = note?.fields.Front ?? ''
  const back = note?.fields.Back ?? ''
  return card.ordinal === 1
    ? { prompt: back, answer: front }
    : { prompt: front, answer: back }
}

export function ReviewPage() {
  const { deckId = '' } = useParams()
  return <ReviewScreen key={deckId} deckId={deckId} />
}

function ReviewScreen({ deckId }: { deckId: string }) {
  const session = useReviewSession(deckId)
  const { data, current, revealed, reveal, rate, undo, canUndo } = session

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return
      const mod = event.ctrlKey || event.metaKey

      if (mod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (canUndo) void undo()
        return
      }
      if (mod || event.altKey) return

      if (event.key === ' ' || event.code === 'Space') {
        if (!current) return
        event.preventDefault()
        // Stop a focused button from also being clicked when Space is released.
        if (event.target instanceof HTMLButtonElement) event.target.blur()
        if (event.repeat) return
        if (revealed) void rate(Rating.Good)
        else reveal()
        return
      }

      const rating = KEY_TO_RATING[event.key]
      if (rating !== undefined && revealed && current && !event.repeat) {
        event.preventDefault()
        void rate(rating)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, revealed, reveal, rate, undo, canUndo])

  const deck = data?.deck

  return (
    <>
      <Seo
        title={deck ? `ทบทวน · ${deck.name}` : 'ทบทวน'}
        description="เซสชันทบทวนแฟลชการ์ดด้วย FSRS"
        noindex
      />
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-8 sm:px-10 sm:py-10">
        {data === undefined ? (
          <p className="text-sm text-muted-foreground" aria-busy="true">
            กำลังเตรียมเซสชันทบทวน…
          </p>
        ) : data === null ? (
          <div className={panelClass}>
            <h1 className="font-display text-3xl font-bold tracking-tight">ไม่พบสำรับนี้</h1>
            <p className="mt-2 text-muted-foreground">
              {session.error ?? 'สำรับอาจถูกลบไปแล้ว'}
            </p>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              กลับไปที่สำรับการ์ด
            </Link>
          </div>
        ) : (
          <ReviewBody session={session} />
        )}
      </section>
    </>
  )
}

function ReviewBody({ session }: { session: ReviewSession }) {
  const { data, queue, current, previews, revealed, canUndo, error } = session
  if (!data || !queue) return null
  const { deck } = data

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link to="/app" className={`${ghostButton} -ml-3`} aria-label="กลับไปที่สำรับการ์ด">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
          <h1 className="truncate font-display text-2xl font-bold tracking-tight">
            {deck.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DueCounts counts={queue.counts} />
          <button
            type="button"
            className={ghostButton}
            onClick={() => void session.undo()}
            disabled={!canUndo}
            title="เลิกทำ (Ctrl+Z)"
          >
            <Undo2 className="size-4" aria-hidden="true" />
            เลิกทำ
          </button>
        </div>
      </header>

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {current ? (
        <CardView
          card={current}
          note={data.notes.get(current.noteId)}
          revealed={revealed}
          previews={previews}
          onReveal={session.reveal}
          onRate={(rating) => void session.rate(rating)}
        />
      ) : (
        <DoneView session={session} />
      )}
    </>
  )
}

function CardView({
  card,
  note,
  revealed,
  previews,
  onReveal,
  onRate,
}: {
  card: Card
  note: Note | undefined
  revealed: boolean
  previews: ReviewSession['previews']
  onReveal: () => void
  onRate: (rating: Rating) => void
}) {
  const { prompt, answer } = cardSides(card, note)

  return (
    <div className="mt-6 flex flex-1 flex-col">
      <article
        aria-label="การ์ดปัจจุบัน"
        className={`${panelClass} flex min-h-72 flex-1 flex-col sm:p-10`}
      >
        <p className="text-xs font-semibold tracking-wide text-muted-foreground">
          {STATE_LABELS[card.state]}
          {card.ordinal === 1 && ' · ด้านกลับ'}
        </p>
        <p
          data-testid="card-prompt"
          className="mt-4 font-serif text-3xl leading-snug break-words whitespace-pre-wrap text-foreground"
        >
          {prompt || '(ไม่มีเนื้อหา)'}
        </p>
        {revealed && (
          <>
            <hr className="my-6 border-border" />
            <p
              data-testid="card-answer"
              className="text-xl leading-relaxed break-words whitespace-pre-wrap text-foreground"
            >
              {answer || '(ไม่มีเนื้อหา)'}
            </p>
          </>
        )}
      </article>

      <div className="mt-6">
        {revealed ? (
          <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <legend className="sr-only">ให้คะแนนความจำ</legend>
            {RATING_BUTTONS.map((button) => {
              const interval = previews
                ? formatInterval(previews[button.rating].intervalMs)
                : ''
              return (
                <button
                  key={button.rating}
                  type="button"
                  onClick={() => onRate(button.rating)}
                  aria-label={`${button.label} (${button.key}) · ${interval}`}
                  aria-keyshortcuts={button.key}
                  className={cn(
                    'flex flex-col items-center gap-0.5 rounded-2xl border-2 bg-card px-3 py-3 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    button.className,
                  )}
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    {interval}
                  </span>
                  <span className="text-base font-bold">{button.label}</span>
                  <kbd className="font-mono text-[11px] text-ink-faint">{button.key}</kbd>
                </button>
              )
            })}
          </fieldset>
        ) : (
          <button
            type="button"
            onClick={onReveal}
            aria-keyshortcuts="Space"
            className={`${primaryButton} w-full py-3.5 text-base`}
          >
            แสดงคำตอบ
            <kbd className="rounded-md bg-primary-foreground/15 px-1.5 font-mono text-xs">
              Space
            </kbd>
          </button>
        )}
      </div>
    </div>
  )
}

function DoneView({ session }: { session: ReviewSession }) {
  const { data, queue, canUndo, sessionNow } = session
  if (!data || !queue) return null
  const { deck } = data
  const addCardsLink = (
    <Link to={`/app/decks/${deck.id}`} className={secondaryButton}>
      <Plus className="size-4" aria-hidden="true" />
      เพิ่มการ์ด
    </Link>
  )
  const undoButton = canUndo && (
    <button type="button" className={secondaryButton} onClick={() => void session.undo()}>
      <Undo2 className="size-4" aria-hidden="true" />
      เลิกทำ
    </button>
  )

  if (data.cards.length === 0) {
    return (
      <div className={`${panelClass} mt-6 text-center`}>
        <h2 className="font-display text-2xl font-bold tracking-tight">สำรับนี้ยังไม่มีการ์ด</h2>
        <p className="mt-2 text-muted-foreground">เพิ่มการ์ดก่อน แล้วกลับมาทบทวนที่นี่</p>
        <div className="mt-6 flex justify-center">{addCardsLink}</div>
      </div>
    )
  }

  if (queue.nextLearningDue !== null) {
    const wait = Math.max(0, queue.nextLearningDue - LEARN_AHEAD_MS - sessionNow)
    return (
      <div className={`${panelClass} mt-6 text-center`}>
        <h2 className="font-display text-2xl font-bold tracking-tight">ทบทวนครบชุดนี้แล้ว</h2>
        <p className="mt-2 text-muted-foreground">
          การ์ดที่กำลังเรียนจะกลับมาในอีก {formatInterval(wait)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {undoButton}
          <Link to="/app" className={primaryButton}>
            กลับไปที่สำรับการ์ด
          </Link>
          {addCardsLink}
        </div>
      </div>
    )
  }

  return (
    <div className={`${panelClass} mt-6 text-center`}>
      <PartyPopper className="mx-auto size-10 text-kage-pink" aria-hidden="true" />
      <h2 className="mt-4 font-display text-3xl font-bold tracking-tight">
        ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว
      </h2>
      <p className="mt-2 text-muted-foreground">
        วันนี้คุณตอบไปแล้ว {data.todayLogs.length} ครั้ง กลับมาพรุ่งนี้เพื่อทบทวนการ์ดที่ถึงกำหนด
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {undoButton}
        <Link to="/app" className={primaryButton}>
          กลับไปที่สำรับการ์ด
        </Link>
        {addCardsLink}
      </div>
    </div>
  )
}
