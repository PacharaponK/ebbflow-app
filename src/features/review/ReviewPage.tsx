import { ArrowLeft, Info, PartyPopper, Plus, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { RichContent } from '@/components/RichContent'
import { Seo } from '@/components/Seo'
import type { Card, Note } from '@/db/types'
import { CardState, Rating } from '@/db/types'
import {
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { CardInfoDialog } from '@/features/cards/CardInfoDialog'
import { DueCounts } from '@/features/decks/DueCounts'
import { renderCloze } from '@/lib/cloze'
import { isBlankHtml } from '@/lib/html'
import { playSounds, soundNamesIn, stopSounds } from '@/lib/media'
import { modKeyLabel } from '@/lib/platform'
import { formatInterval } from '@/lib/time'
import { cn } from '@/lib/utils'
import { LEARN_AHEAD_MS } from '@/scheduler/defaults'
import { type ReviewSession, useReviewSession } from './use-review-session'
import { displayDeckName } from '@/lib/deck-tree'

const RATING_BUTTONS = [
  {
    rating: Rating.Again,
    key: '1',
    label: 'อีกครั้ง',
    className: 'border-state-relearn/40 hover:bg-state-relearn/10 text-state-relearn-ink',
  },
  {
    rating: Rating.Hard,
    key: '2',
    label: 'ยาก',
    className: 'border-state-learn/50 hover:bg-state-learn/10 text-state-learn-ink',
  },
  {
    rating: Rating.Good,
    key: '3',
    label: 'ดี',
    className: 'border-state-review/50 hover:bg-state-review/10 text-state-review-ink',
  },
  {
    rating: Rating.Easy,
    key: '4',
    label: 'ง่าย',
    className: 'border-state-new/40 hover:bg-state-new/10 text-state-new-ink',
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
    target.closest('#sync') !== null ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

const EMPTY_FIELD = '<p>(ไม่มีเนื้อหา)</p>'

interface CardSides {
  /** Shown before the answer is revealed. */
  prompt: string
  /** Replaces the prompt once revealed (a cloze fills its blank). */
  revealedPrompt: string
  /** Shown under the line once revealed; a cloze's optional extra may be blank. */
  answer: string
  answerOptional: boolean
  /** Which card of the note this is, after the card state. */
  sideLabel: string | null
}

/**
 * A card's sides. Basic: ordinal 0 asks Front, ordinal 1 (reverse) asks Back. Cloze:
 * ordinal n blanks cloze n, and the answer is the note's extra text.
 */
function cardSides(card: Card, note: Note | undefined): CardSides {
  if (note?.type === 'cloze') {
    const text = note.fields.Text ?? ''
    return {
      prompt: renderCloze(text, card.ordinal, 'front'),
      revealedPrompt: renderCloze(text, card.ordinal, 'back'),
      answer: note.fields.Extra ?? '',
      answerOptional: true,
      sideLabel: `ช่องที่ ${card.ordinal}`,
    }
  }
  const front = note?.fields.Front ?? ''
  const back = note?.fields.Back ?? ''
  const reverse = card.ordinal === 1
  const prompt = reverse ? back : front
  return {
    prompt,
    revealedPrompt: prompt,
    answer: reverse ? front : back,
    answerOptional: false,
    sideLabel: reverse ? 'ด้านกลับ' : null,
  }
}

export function ReviewPage() {
  const { deckId = '' } = useParams()
  return <ReviewScreen key={deckId} deckId={deckId} />
}

function ReviewScreen({ deckId }: { deckId: string }) {
  const session = useReviewSession(deckId)
  const { data, current, revealed, reveal, rate, undo, canUndo } = session
  const hasInteractedRef = useRef(false)
  const [infoOpen, setInfoOpen] = useState(false)

  const handleReveal = useCallback(() => {
    hasInteractedRef.current = true
    reveal()
  }, [reveal])

  const handleRate = useCallback(
    async (rating: Rating) => {
      hasInteractedRef.current = true
      await rate(rating)
    },
    [rate],
  )

  const handleUndo = useCallback(async () => {
    if (!canUndo) return
    hasInteractedRef.current = true
    await undo()
  }, [canUndo, undo])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return
      // The card info dialog has the keyboard while it is open.
      if (document.querySelector('dialog[open]')) return
      const mod = event.ctrlKey || event.metaKey

      if (mod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (canUndo) void handleUndo()
        return
      }
      if (mod || event.altKey) return

      // By key position, so it also works with a Thai keyboard layout.
      if (event.code === 'KeyI' && current && !event.repeat) {
        event.preventDefault()
        setInfoOpen(true)
        return
      }

      if (event.key === ' ' || event.code === 'Space') {
        if (!current) return
        event.preventDefault()
        // Stop a focused button from also being clicked when Space is released.
        if (event.target instanceof HTMLButtonElement) event.target.blur()
        if (event.repeat) return
        if (revealed) void handleRate(Rating.Good)
        else handleReveal()
        return
      }

      const rating = KEY_TO_RATING[event.key]
      if (rating !== undefined && revealed && current && !event.repeat) {
        event.preventDefault()
        void handleRate(rating)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, revealed, handleReveal, handleRate, handleUndo, canUndo])

  const deck = data?.deck

  return (
    <>
      <Seo
        title={deck ? `ทบทวน · ${displayDeckName(deck.name)}` : 'ทบทวน'}
        description="เซสชันทบทวนแฟลชการ์ดด้วย FSRS"
        noindex
      />
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-5 pb-6 sm:px-10 sm:py-10">
        {data === undefined ? (
          <div aria-busy="true" className="flex flex-1 flex-col gap-6">
            <span className="sr-only">กำลังเตรียมเซสชันทบทวน…</span>
            <div className="flex items-center justify-between gap-3">
              <div className="h-8 w-44 animate-pulse rounded-full bg-muted" />
              <div className="h-7 w-40 animate-pulse rounded-full bg-muted" />
            </div>
            <div className={`${panelClass} flex min-h-72 flex-1 flex-col gap-4 sm:p-10`}>
              <div className="h-3.5 w-20 animate-pulse rounded-full bg-muted" />
              <div className="mt-2 h-8 w-3/4 animate-pulse rounded-2xl bg-muted" />
              <div className="h-8 w-1/2 animate-pulse rounded-2xl bg-muted" />
            </div>
            <div className="h-12 w-full animate-pulse rounded-full bg-muted" />
          </div>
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
          <ReviewBody
            session={session}
            hasInteractedRef={hasInteractedRef}
            onReveal={handleReveal}
            onRate={handleRate}
            onUndo={handleUndo}
            onInfo={() => setInfoOpen(true)}
          />
        )}
      </section>
      <CardInfoDialog
        cardId={infoOpen && current ? current.id : null}
        onClose={() => setInfoOpen(false)}
      />
    </>
  )
}

function ReviewBody({
  session,
  hasInteractedRef,
  onReveal,
  onRate,
  onUndo,
  onInfo,
}: {
  session: ReviewSession
  hasInteractedRef: React.RefObject<boolean>
  onReveal: () => void
  onRate: (rating: Rating) => Promise<void>
  onUndo: () => Promise<void>
  onInfo: () => void
}) {
  const { data, queue, current, previews, revealed, canUndo, error } = session
  if (!data || !queue) return null
  const { deck } = data
  const modKey = modKeyLabel()

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link to="/app" className={`${ghostButton} -ml-3`} aria-label="กลับ ไปที่สำรับการ์ด">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="text-xs sm:hidden" aria-hidden="true">
              กลับ
            </span>
          </Link>
          <h1 className="truncate font-display text-2xl font-bold tracking-tight">
            {displayDeckName(deck.name)}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DueCounts counts={queue.counts} />
          {current && (
            <button
              type="button"
              className={cn(ghostButton, 'max-sm:px-2.5')}
              onClick={onInfo}
              aria-keyshortcuts="I"
              title="ข้อมูลการ์ด (I)"
            >
              <Info className="size-4" aria-hidden="true" />
              <span className="max-sm:sr-only">ข้อมูลการ์ด</span>
            </button>
          )}
          <button
            type="button"
            className={cn(ghostButton, 'max-sm:px-2.5')}
            onClick={() => void onUndo()}
            disabled={!canUndo}
            title={`เลิกทำ (${modKey}+Z)`}
          >
            <Undo2 className="size-4" aria-hidden="true" />
            <span className="max-sm:sr-only">เลิกทำ</span>
          </button>
        </div>
      </header>

      <ReviewProgress done={data.todayLogs.length} remaining={queue.cards.length} />

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {current ? (
        <CardView
          key={current.id}
          autoplay={!data.mutedDecks.has(current.deckId)}
          card={current}
          note={data.notes.get(current.noteId)}
          revealed={revealed}
          previews={previews}
          hasInteractedRef={hasInteractedRef}
          onReveal={onReveal}
          onRate={(rating) => void onRate(rating)}
        />
      ) : (
        <DoneView session={session} onUndo={onUndo} />
      )}
    </>
  )
}

/**
 * Today's progress in this deck: answers given out of answers given plus cards left. A card
 * answered Again stays in the queue, but its answer still counts, so the bar only moves on.
 */
function ReviewProgress({ done, remaining }: { done: number; remaining: number }) {
  const total = done + remaining
  if (total === 0) return null
  return (
    <div className="mt-4 flex items-center gap-3">
      <progress
        aria-label="ความคืบหน้าวันนี้"
        aria-valuetext={`ตอบแล้ว ${done} ครั้ง เหลือ ${remaining} การ์ด`}
        value={done}
        max={total}
        className="h-2 flex-1 appearance-none overflow-hidden rounded-full border-0 bg-muted [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-state-review [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-state-review [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-300 motion-reduce:[&::-webkit-progress-value]:transition-none"
      />
      <p
        aria-hidden="true"
        className="shrink-0 text-xs text-muted-foreground tabular-nums"
      >
        ตอบแล้ว {done} · เหลือ {remaining}
      </p>
    </div>
  )
}

function CardView({
  card,
  autoplay,
  note,
  revealed,
  previews,
  hasInteractedRef,
  onReveal,
  onRate,
}: {
  autoplay: boolean
  card: Card
  note: Note | undefined
  revealed: boolean
  previews: ReviewSession['previews']
  hasInteractedRef: React.RefObject<boolean>
  onReveal: () => void
  onRate: (rating: Rating) => void
}) {
  const { prompt, revealedPrompt, answer, answerOptional, sideLabel } = cardSides(
    card,
    note,
  )
  const showAnswer = !(answerOptional && isBlankHtml(answer))
  const promptRef = useRef<HTMLDivElement>(null)
  const answerRef = useRef<HTMLDivElement>(null)
  const revealBtnRef = useRef<HTMLButtonElement>(null)
  const modKey = modKeyLabel()

  useEffect(() => {
    if (revealed) {
      // A cloze with no extra text has no answer block: focus the filled-in prompt.
      const target = answerRef.current ?? promptRef.current
      target?.focus()
    } else if (hasInteractedRef.current) {
      revealBtnRef.current?.focus()
    }
  }, [revealed, hasInteractedRef])

  // Sounds play by themselves like in Anki: the question's when the card shows, the
  // answer's when it is revealed. R plays the side again.
  const questionSounds = soundNamesIn(prompt).join('\n')
  const answerSounds = revealed && showAnswer ? soundNamesIn(answer).join('\n') : ''
  const hasSounds = questionSounds !== '' || answerSounds !== ''
  useEffect(() => {
    const names = revealed ? answerSounds : questionSounds
    if (autoplay && names) playSounds(names.split('\n'))
    return stopSounds
    // card.id: the next card plays its sounds even when they are the same files.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [autoplay, card.id, revealed, questionSounds, answerSounds])

  useEffect(() => {
    if (!hasSounds) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== 'KeyR' || event.repeat || isTypingTarget(event.target)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      const names = [questionSounds, answerSounds].filter(Boolean).join('\n')
      playSounds(names.split('\n'))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hasSounds, questionSounds, answerSounds])

  return (
    <div className="mt-4 flex flex-1 flex-col sm:mt-6">
      <article
        aria-label="การ์ดปัจจุบัน"
        className={`${panelClass} flex min-h-64 flex-1 flex-col sm:min-h-72 sm:p-10`}
      >
        <p className="text-xs font-semibold tracking-wide text-muted-foreground">
          {STATE_LABELS[card.state]}
          {sideLabel && ` · ${sideLabel}`}
        </p>
        <RichContent
          ref={promptRef}
          tabIndex={-1}
          data-testid="card-prompt"
          className="mt-4 font-display text-2xl leading-snug break-words text-foreground focus:outline-none sm:text-3xl"
          html={isBlankHtml(prompt) ? EMPTY_FIELD : revealed ? revealedPrompt : prompt}
        />
        <div aria-live="polite">
          {revealed && showAnswer && (
            <>
              <hr className="my-6 border-border" />
              <RichContent
                ref={answerRef}
                tabIndex={-1}
                data-testid="card-answer"
                className="text-lg leading-relaxed break-words text-foreground focus:outline-none sm:text-xl"
                html={isBlankHtml(answer) ? EMPTY_FIELD : answer}
              />
            </>
          )}
        </div>
      </article>

      <div className="sticky bottom-0 z-10 -mx-4 mt-4 bg-background/95 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:mt-6 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {revealed ? (
          <>
            <fieldset className="grid grid-cols-4 gap-2 sm:gap-3">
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
                    aria-keyshortcuts={button.key}
                    className={cn(
                      'flex min-w-0 flex-col items-center gap-0.5 rounded-2xl border-2 bg-card px-1 py-3 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:px-3 pointer-coarse:py-4',
                      button.className,
                    )}
                  >
                    {/* Read as "word, interval": the interval only sits on top visually. */}
                    <span className="text-base font-bold whitespace-nowrap">
                      {button.label}
                    </span>{' '}
                    <span className="order-first text-xs font-medium whitespace-nowrap">
                      {interval}
                    </span>
                    <kbd
                      aria-hidden="true"
                      className="font-mono text-[11px] text-ink-faint pointer-coarse:hidden"
                    >
                      {button.key}
                    </kbd>
                  </button>
                )
              })}
            </fieldset>
            {/* Keyboard help only where there is likely a keyboard: not on phones or tablets. */}
            <p className="mt-2.5 text-center text-xs text-ink-faint pointer-coarse:hidden">
              กด 1–4 เพื่อให้คะแนน · Space แทน &quot;ดี&quot; · {modKey}+Z เลิกทำ
              {hasSounds && ' · R เล่นเสียงอีกครั้ง'}
            </p>
          </>
        ) : (
          <button
            ref={revealBtnRef}
            type="button"
            onClick={onReveal}
            aria-keyshortcuts="Space"
            className={`${primaryButton} w-full py-3.5 text-base`}
          >
            แสดงคำตอบ
            <kbd className="rounded-md bg-primary-foreground/15 px-1.5 font-mono text-xs pointer-coarse:hidden">
              Space
            </kbd>
          </button>
        )}
      </div>
    </div>
  )
}

function DoneView({
  session,
  onUndo,
}: {
  session: ReviewSession
  onUndo: () => Promise<void>
}) {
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
    <button type="button" className={secondaryButton} onClick={() => void onUndo()}>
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

  if (data.todayLogs.length === 0) {
    return (
      <div className={`${panelClass} mt-6 text-center`}>
        <h2 className="font-display text-2xl font-bold tracking-tight">
          ยังไม่มีการ์ดที่ถึงกำหนดทบทวน
        </h2>
        <p className="mt-2 text-muted-foreground">
          การ์ดในสำรับนี้ยังไม่ถึงเวลาทบทวนรอบถัดไป กลับมาใหม่เมื่อถึงกำหนด หรือเพิ่มการ์ดใหม่ได้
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
