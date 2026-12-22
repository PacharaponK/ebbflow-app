import {
  ArrowLeft,
  Info,
  PartyPopper,
  Plus,
  Shuffle,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { RichContent } from '@/components/RichContent'
import { Seo } from '@/components/Seo'
import type { Card, Note } from '@/db/types'
import { CardState, Rating, RATINGS } from '@/db/types'
import {
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { CardInfoDialog } from '@/features/cards/CardInfoDialog'
import {
  RATING_COLORS,
  RATING_HINTS,
  RATING_NAMES_BY_LOCALE,
} from '@/features/cards/labels'
import { getTutorialDeck } from '@/features/decks/tutorial-deck'
import { DueCounts, NextStudy } from '@/features/decks/DueCounts'
import { playAnswerSound, useAnswerSounds } from '@/lib/answer-sounds'
import { renderCloze } from '@/lib/cloze'
import { displayDeckName } from '@/lib/deck-tree'
import { isBlankHtml } from '@/lib/html'
import { type Locale, useT } from '@/lib/i18n'
import { playSounds, soundNamesIn, stopSounds } from '@/lib/media'
import { modKeyLabel } from '@/lib/platform'
import { examTime, localDate } from '@/features/study/exam'
import { type Answer, sessionSummary } from '@/features/study/practice'
import { formatDuration, formatInterval, learningDayStart } from '@/lib/time'
import { cn } from '@/lib/utils'
import { dueForecast } from '@/lib/stats'
import { DEFAULT_ROLLOVER_HOUR, LEARN_AHEAD_MS } from '@/scheduler/defaults'
import { isEarlyLearning, repeatsImmediately } from '@/scheduler/queue'
import { type ReviewSession, useReviewSession } from './use-review-session'

const STATE_LABELS_BY_LOCALE: Record<Locale, Record<CardState, string>> = {
  th: {
    [CardState.New]: 'การ์ดใหม่',
    [CardState.Learning]: 'กำลังเรียน',
    [CardState.Review]: 'ทบทวน',
    [CardState.Relearning]: 'เรียนซ้ำ',
  },
  en: {
    [CardState.New]: 'New',
    [CardState.Learning]: 'Learning',
    [CardState.Review]: 'Review',
    [CardState.Relearning]: 'Relearning',
  },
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
function cardSides(card: Card, note: Note | undefined, locale: Locale): CardSides {
  if (note?.type === 'cloze') {
    const text = note.fields.Text ?? ''
    return {
      prompt: renderCloze(text, card.ordinal, 'front'),
      revealedPrompt: renderCloze(text, card.ordinal, 'back'),
      answer: note.fields.Extra ?? '',
      answerOptional: true,
      sideLabel: locale === 'en' ? `Cloze ${card.ordinal}` : `ช่องที่ ${card.ordinal}`,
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
    sideLabel: reverse ? (locale === 'en' ? 'Reversed' : 'ด้านกลับ') : null,
  }
}

export function StudyKeys({
  current,
  revealed,
  handleReveal,
  handleRate,
  handleUndo,
  canUndo,
  setInfoOpen,
}: {
  current: Card | null
  revealed: boolean
  handleReveal: () => void
  handleRate: (rating: Rating) => void
  handleUndo: () => void
  canUndo: boolean
  setInfoOpen: (open: boolean) => void
}) {
  // The first shortcut must work as soon as the card is painted.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return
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
        if (
          !current ||
          (event.target instanceof Element && event.target.closest('button, a, summary'))
        )
          return
        event.preventDefault()
        if (event.repeat) return
        if (revealed) void handleRate(Rating.Good)
        else handleReveal()
        return
      }

      const rating = RATINGS.find((value) => String(value) === event.key)
      if (rating !== undefined && revealed && current && !event.repeat) {
        event.preventDefault()
        void handleRate(rating)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, revealed, handleReveal, handleRate, handleUndo, canUndo, setInfoOpen])

  return null
}

export function ReviewPage() {
  const { deckId = '' } = useParams()
  const [params] = useSearchParams()
  const [today] = useState(() => localDate(Date.now()))
  const date = params.get('exam') ?? ''
  const exam =
    date >= today && Number.isFinite(examTime(date)) ? examTime(date) : undefined
  return <ReviewScreen key={deckId + date} deckId={deckId} exam={exam} />
}

function ReviewScreen({ deckId, exam }: { deckId: string; exam?: number }) {
  const { t } = useT()
  const session = useReviewSession(deckId, exam)
  const { data, current, revealed, reveal, rate, undo, canUndo, toggleShuffle } = session
  const hasInteractedRef = useRef(false)
  const [infoOpen, setInfoOpen] = useState(false)

  const handleReveal = useCallback(() => {
    hasInteractedRef.current = true
    reveal()
  }, [reveal])

  const handleRate = useCallback(
    async (rating: Rating) => {
      hasInteractedRef.current = true
      playAnswerSound(rating)
      await rate(rating)
    },
    [rate],
  )

  const handleUndo = useCallback(async () => {
    if (!canUndo) return
    hasInteractedRef.current = true
    await undo()
  }, [canUndo, undo])

  const deck = data?.deck

  return (
    <>
      <Seo
        title={
          deck
            ? `${t('ทบทวน', 'Review')} · ${displayDeckName(deck.name)}`
            : t('ทบทวน', 'Review')
        }
        description={t('เซสชันทบทวนแฟลชการ์ดด้วย FSRS', 'FSRS flashcard review session')}
        noindex
      />
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-3 pb-2 sm:px-10 sm:py-10">
        {data === undefined ? (
          <div aria-busy="true" className="flex flex-1 flex-col gap-6">
            <span className="sr-only">
              {t('กำลังเตรียมเซสชันทบทวน…', 'Preparing review session…')}
            </span>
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
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {t('ไม่พบสำรับนี้', 'Deck not found')}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {session.error ?? t('สำรับอาจถูกลบไปแล้ว', 'This deck may have been deleted.')}
            </p>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              {t('กลับไปที่สำรับการ์ด', 'Back to decks')}
            </Link>
          </div>
        ) : (
          <ReviewBody
            session={session}
            exam={exam !== undefined}
            hasInteractedRef={hasInteractedRef}
            onReveal={handleReveal}
            onRate={handleRate}
            onUndo={handleUndo}
            onInfo={() => setInfoOpen(true)}
            onToggleShuffle={toggleShuffle}
          />
        )}
      </section>
      <StudyKeys
        {...{
          current,
          revealed,
          handleReveal,
          handleRate,
          handleUndo,
          canUndo,
          setInfoOpen,
        }}
      />
      <CardInfoDialog
        cardId={infoOpen && current ? current.id : null}
        onClose={() => setInfoOpen(false)}
      />
    </>
  )
}

function ReviewBody({
  exam,
  session,
  hasInteractedRef,
  onReveal,
  onRate,
  onUndo,
  onInfo,
  onToggleShuffle,
}: {
  exam: boolean
  session: ReviewSession
  hasInteractedRef: React.RefObject<boolean>
  onReveal: () => void
  onRate: (rating: Rating) => Promise<void>
  onUndo: () => Promise<void>
  onInfo: () => void
  onToggleShuffle: () => void
}) {
  const { t } = useT()
  const { data, queue, current, previews, revealed, canUndo, shuffled, error } = session
  const [soundsOn, setSoundsOn] = useAnswerSounds()
  if (!data || !queue) return null
  const { deck } = data
  const modKey = modKeyLabel()
  const dayStart = learningDayStart(session.sessionNow, DEFAULT_ROLLOVER_HOUR)
  const todayCount = data.todayLogs.filter((log) => log.reviewedAt >= dayStart).length

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-1 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to={exam ? '/app/exam' : '/app'}
            className={`${ghostButton} -ml-3 shrink-0 whitespace-nowrap`}
            aria-label={
              exam
                ? t('กลับไปที่แผนสอบ', 'Back to exam plan')
                : t('กลับ ไปที่สำรับการ์ด', 'Back to decks')
            }
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="text-xs sm:hidden" aria-hidden="true">
              {t('กลับ', 'Back')}
            </span>
          </Link>
          <h1 className="truncate font-display text-xl font-bold tracking-tight sm:text-2xl">
            {exam && t('แผนสอบ · ', 'Exam plan · ')}
            {displayDeckName(deck.name)}
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto sm:gap-2">
          <DueCounts
            counts={queue.counts}
            className="max-[360px]:gap-1 max-[360px]:[&_li]:gap-0.5 max-[360px]:[&_li]:px-1"
          />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {current && (
              <button
                type="button"
                className={cn(
                  ghostButton,
                  'max-sm:px-2',
                  shuffled &&
                    'bg-primary text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground',
                )}
                aria-pressed={shuffled}
                onClick={onToggleShuffle}
                title={
                  shuffled
                    ? t(
                        'ปิดการสุ่มคิวสำหรับรอบนี้ (การ์ดที่กำลังเรียนยังมาก่อนตาม FSRS)',
                        'Turn off shuffle for this session (due learning cards still come first)',
                      )
                    : t(
                        'สุ่มลำดับคิวสำหรับรอบนี้ (การ์ดที่กำลังเรียนยังมาก่อนตาม FSRS)',
                        'Shuffle queue for this session (due learning cards still come first)',
                      )
                }
              >
                <Shuffle className="size-4" aria-hidden="true" />
                <span className="max-sm:sr-only">{t('สุ่มคิว', 'Shuffle')}</span>
              </button>
            )}
            {current && (
              <button
                type="button"
                className={cn(ghostButton, 'max-sm:px-2')}
                aria-pressed={soundsOn}
                onClick={() => setSoundsOn(!soundsOn)}
                title={
                  soundsOn
                    ? t('ปิดเสียงตอนกดปุ่มตอบ', 'Turn off answer sounds')
                    : t('เปิดเสียงตอนกดปุ่มตอบ', 'Turn on answer sounds')
                }
              >
                {soundsOn ? (
                  <Volume2 className="size-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="size-4" aria-hidden="true" />
                )}
                <span className="max-sm:sr-only">{t('เสียงตอบ', 'Answer sounds')}</span>
              </button>
            )}
            {current && (
              <button
                type="button"
                className={cn(ghostButton, 'max-sm:px-2')}
                onClick={onInfo}
                aria-keyshortcuts="I"
                title={t('ข้อมูลการ์ด (I)', 'Card info (I)')}
              >
                <Info className="size-4" aria-hidden="true" />
                <span className="max-sm:sr-only">{t('ข้อมูลการ์ด', 'Card info')}</span>
              </button>
            )}
            <button
              type="button"
              className={cn(ghostButton, 'max-sm:px-2')}
              onClick={() => void onUndo()}
              disabled={!canUndo}
              title={`${t('เลิกทำ', 'Undo')} (${modKey}+Z)`}
            >
              <Undo2 className="size-4" aria-hidden="true" />
              <span className="max-sm:sr-only">{t('เลิกทำ', 'Undo')}</span>
            </button>
          </div>
        </div>
      </header>

      <ReviewProgress done={todayCount} remaining={queue.cards.length} />

      {current && !revealed && isEarlyLearning(current, session.sessionNow) && (
        <output className="mt-3 block text-center text-sm text-muted-foreground">
          {t(
            'ไม่มีใบอื่นถึงคิว จึงให้ฝึกซ้ำก่อนเวลา',
            'No other cards are due, so you can practise this one early.',
          )}{' '}
          <Link
            className="font-semibold text-primary underline"
            to={exam ? '/app/exam' : '/app'}
          >
            {t('พักก่อน', 'Take a break')}
          </Link>
        </output>
      )}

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
          queue={queue.cards}
          hasInteractedRef={hasInteractedRef}
          onReveal={onReveal}
          onRate={(rating) => void onRate(rating)}
        />
      ) : (
        <DoneView todayCount={todayCount} exam={exam} session={session} onUndo={onUndo} />
      )}
    </>
  )
}

export function ReviewProgress({
  done,
  remaining,
  practice,
}: {
  done: number
  remaining: number
  practice?: boolean
}) {
  const { t } = useT()
  const total = done + remaining
  if (total === 0) return null
  return (
    <div className="mt-2 flex items-center gap-3 sm:mt-4">
      <progress
        aria-label={
          practice
            ? t('ความคืบหน้ารอบนี้', 'Round progress')
            : t('ความคืบหน้าวันนี้', "Today's progress")
        }
        aria-valuetext={t(
          `ตอบแล้ว ${done} ครั้ง เหลือ ${remaining} การ์ด`,
          `${done} answered, ${remaining} remaining`,
        )}
        value={done}
        max={total}
        className="h-2 flex-1 appearance-none overflow-hidden rounded-full border-0 bg-muted [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-state-review [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-state-review"
      />
      <p
        aria-hidden="true"
        className="shrink-0 text-xs text-muted-foreground tabular-nums"
      >
        {t(
          `ตอบ ${done} ครั้ง · เหลือ ${remaining} ใบ`,
          `Answers ${done} · Left ${remaining}`,
        )}
      </p>
    </div>
  )
}

export function CardView({
  card,
  autoplay,
  note,
  revealed,
  previews,
  queue,
  hasInteractedRef,
  onReveal,
  onRate,
}: {
  autoplay: boolean
  card: Card
  note: Note | undefined
  revealed: boolean
  previews: ReviewSession['previews']
  queue?: readonly Card[]
  hasInteractedRef: React.RefObject<boolean>
  onReveal: () => void
  onRate: (rating: Rating) => void
}) {
  const { locale, t } = useT()
  const emptyField = `<p>(${t('ไม่มีเนื้อหา', 'empty')})</p>`
  const { prompt, revealedPrompt, answer, answerOptional, sideLabel } = cardSides(
    card,
    note,
    locale,
  )
  const showAnswer = !(answerOptional && isBlankHtml(answer))
  const promptRef = useRef<HTMLDivElement>(null)
  const answerRef = useRef<HTMLDivElement>(null)
  const revealBtnRef = useRef<HTMLButtonElement>(null)
  const modKey = modKeyLabel()

  useEffect(() => {
    if (revealed) {
      const target = answerRef.current ?? promptRef.current
      target?.focus()
    } else if (hasInteractedRef.current) {
      revealBtnRef.current?.focus()
    }
  }, [revealed, hasInteractedRef])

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
    <div className="mt-3 flex flex-1 flex-col sm:mt-6">
      <article
        aria-label={t('การ์ดปัจจุบัน', 'Current card')}
        className={`${panelClass} flex min-h-64 flex-1 flex-col sm:min-h-72 sm:p-10`}
      >
        <p className="text-xs font-semibold tracking-wide text-muted-foreground">
          {STATE_LABELS_BY_LOCALE[locale][card.state]}
          {sideLabel && ` · ${sideLabel}`}
        </p>
        <RichContent
          ref={promptRef}
          tabIndex={-1}
          data-testid="card-prompt"
          className="mt-3 font-display text-xl leading-normal break-words text-foreground focus:outline-none min-[360px]:text-2xl sm:text-3xl"
          html={isBlankHtml(prompt) ? emptyField : revealed ? revealedPrompt : prompt}
        />
        <div aria-live="polite">
          {revealed && showAnswer && (
            <>
              <hr className="my-4 border-border sm:my-6" />
              <RichContent
                ref={answerRef}
                tabIndex={-1}
                data-testid="card-answer"
                className="scroll-mb-28 text-lg leading-relaxed break-words text-foreground focus:outline-none sm:text-xl"
                html={isBlankHtml(answer) ? emptyField : answer}
              />
            </>
          )}
        </div>
      </article>

      <div className="sticky bottom-0 z-10 -mx-4 mt-2 bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:mt-6 sm:bg-transparent sm:p-0">
        {revealed ? (
          <>
            <fieldset className="grid grid-cols-4 gap-1.5 sm:gap-3">
              <legend className="sr-only">
                {t('ให้คะแนนความจำ', 'Rate your recall')}
              </legend>
              {RATINGS.map((rating) => {
                const preview = previews?.[rating]
                const repeatNow =
                  preview &&
                  queue &&
                  repeatsImmediately(preview.card, preview.log.reviewedAt, queue)
                return (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => onRate(rating)}
                    aria-keyshortcuts={String(rating)}
                    className={cn(
                      'flex min-w-0 flex-col items-center gap-0.5 rounded-2xl border-2 bg-card px-0.5 py-2 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:px-3 sm:py-3',
                      RATING_COLORS[rating],
                    )}
                  >
                    <span className="text-base font-bold whitespace-nowrap">
                      {RATING_NAMES_BY_LOCALE[locale][rating]}
                    </span>{' '}
                    {preview && (
                      <span className="order-last text-xs font-medium tabular-nums">
                        {repeatNow
                          ? t('ฝึกซ้ำทันที', 'Now')
                          : formatInterval(preview.intervalMs, locale)}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {RATING_HINTS[locale][rating]}
                    </span>
                    <kbd
                      aria-hidden="true"
                      className="font-mono text-[11px] text-ink-faint pointer-coarse:hidden"
                    >
                      {rating}
                    </kbd>
                  </button>
                )
              })}
            </fieldset>
            <p className="mt-2.5 text-center text-xs text-ink-faint pointer-coarse:hidden">
              {t(
                `กด 1–4 เพื่อให้คะแนน · Space แทน "ดี" · ${modKey}+Z เลิกทำ`,
                `Press 1–4 to rate · Space for "Good" · ${modKey}+Z undo`,
              )}
              {hasSounds && t(' · R เล่นเสียงอีกครั้ง', ' · R replay audio')}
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
            {t('แสดงคำตอบ', 'Show answer')}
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
  todayCount,
  exam,
  session,
  onUndo,
}: {
  todayCount: number
  exam: boolean
  session: ReviewSession
  onUndo: () => Promise<void>
}) {
  const { locale, t } = useT()
  const { data, queue, canUndo, sessionNow } = session
  if (!data || !queue) return null
  const { deck } = data
  const answers = data.todayLogs.slice(data.initialLogCount)
  const practiceLink = (
    <Link
      to={`/app/practice?deck=${encodeURIComponent(deck.id)}`}
      className={secondaryButton}
    >
      {t('ฝึกเพิ่มเติม', 'Custom study')}
    </Link>
  )
  const addCardsLink = (
    <Link to={`/app/decks/${deck.id}`} className={secondaryButton}>
      <Plus className="size-4" aria-hidden="true" />
      {t('เพิ่มการ์ด', 'Add cards')}
    </Link>
  )
  const undoButton = canUndo && (
    <button type="button" className={secondaryButton} onClick={() => void onUndo()}>
      <Undo2 className="size-4" aria-hidden="true" />
      {t('เลิกทำ', 'Undo')}
    </button>
  )

  if (data.cards.length === 0) {
    return (
      <div className={`${panelClass} mt-6 text-center`}>
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {t('สำรับนี้ยังไม่มีการ์ด', 'This deck has no cards yet')}
        </h2>
        <p className="mt-2 text-muted-foreground">
          {t(
            'เพิ่มการ์ดก่อน แล้วกลับมาทบทวนที่นี่',
            'Add some cards first, then come back to review.',
          )}
        </p>
        <div className="mt-6 flex justify-center">{addCardsLink}</div>
      </div>
    )
  }

  const tomorrow = dueForecast(data.cards, sessionNow, 2, DEFAULT_ROLLOVER_HOUR)[1]!.total
  const waiting = queue.nextLearningDue !== null
  const completed = !waiting && todayCount > 0
  // A tutorial can also be resumed from the deck list, in either UI language.
  const finishedTutorial =
    completed &&
    !exam &&
    (deck.description === getTutorialDeck('th').description ||
      deck.description === getTutorialDeck('en').description)
  let title = t('ยังไม่มีการ์ดที่ถึงกำหนดทบทวน', 'No cards due right now')
  let detail = t(
    'การ์ดในสำรับนี้ยังไม่ถึงเวลาทบทวนรอบถัดไป กลับมาใหม่เมื่อถึงกำหนด หรือเพิ่มการ์ดใหม่ได้',
    'None of the cards in this deck are due yet. Come back later or add new cards.',
  )
  if (queue.nextLearningDue !== null) {
    const wait = Math.max(0, queue.nextLearningDue - LEARN_AHEAD_MS - sessionNow)
    title = t('ทบทวนครบชุดนี้แล้ว', 'Done with this batch')
    detail = t(
      `การ์ดที่กำลังเรียนจะกลับมาในอีก ${formatInterval(wait, locale)}`,
      `Learning cards will be ready again in ${formatInterval(wait, locale)}.`,
    )
  } else if (completed || exam) {
    title = exam
      ? t('จบชุดทบทวนตามแผนสอบ', 'Exam study batch complete')
      : t('ยินดีด้วย! ทบทวนครบสำหรับวันนี้แล้ว', "Congratulations! You're done for today")
    detail =
      exam || tomorrow > 0
        ? t(`พรุ่งนี้ถึงกำหนดทบทวน ${tomorrow} ใบ`, `Cards due tomorrow: ${tomorrow}`)
        : t(`วันนี้ตอบไปแล้ว ${todayCount} ครั้ง`, `Reviews today: ${todayCount}`)
  }
  return (
    <div className={`${panelClass} mt-6 text-center`}>
      {completed && (
        <PartyPopper className="mx-auto mb-4 size-10 text-kage-pink" aria-hidden="true" />
      )}
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {title}
      </h2>
      <p className="mt-2 text-muted-foreground">{detail}</p>
      {!exam && <NextStudy at={queue.nextStudyAt} />}
      <SessionSummary answers={answers} />
      {finishedTutorial && (
        <p className="mt-5 text-sm text-muted-foreground">
          {t(
            'เก็บชุดสอนไว้ในสำรับแล้ว ลบได้เมื่อไม่ต้องการ',
            'The tutorial is in your decks. You can delete it anytime.',
          )}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {finishedTutorial ? (
          <>
            <Link to="/app/decks/new" className={primaryButton}>
              {t('สร้างสำรับของฉัน', 'Create my own deck')}
            </Link>
            <Link to="/app/starter-decks" className={secondaryButton}>
              {t('เลือกสำรับพร้อมใช้งาน', 'Browse starter decks')}
            </Link>
            <Link to="/app" className={ghostButton}>
              {t('กลับไปที่สำรับการ์ด', 'Back to decks')}
            </Link>
            {undoButton}
          </>
        ) : (
          <>
            {undoButton}
            {practiceLink}
            <Link to={exam ? '/app/exam' : '/app'} className={primaryButton}>
              {exam
                ? t('ดูแผนสอบ', 'View exam plan')
                : t('กลับไปที่สำรับการ์ด', 'Back to decks')}
            </Link>
            {!exam && addCardsLink}
          </>
        )}
      </div>
    </div>
  )
}

export function SessionSummary({
  answers,
  onRetry,
}: {
  answers: Answer[]
  onRetry?: (ids: string[]) => void
}) {
  const { t, locale } = useT()
  if (!answers.length) return null
  const { cards, counts, durationMs, passed, missed } = sessionSummary(answers)
  const retryLabel = t(
    `ฝึกซ้ำ ${missed.length} ใบที่พลาด`,
    `Retry missed cards (${missed.length})`,
  )
  return (
    <section
      aria-label={t('สรุปรอบนี้', 'Session summary')}
      className="mx-auto mt-5 max-w-md border-t pt-4 text-center"
    >
      <h3 className="font-semibold">{t('สรุปรอบนี้', 'Session summary')}</h3>
      <p className="mt-2 text-sm tabular-nums">
        {t(
          `${cards} ใบ · ตอบ ${answers.length} ครั้ง`,
          `${cards} cards · ${answers.length} answers`,
        )}{' '}
        · {formatDuration(durationMs, locale)}
      </p>
      <p className="mt-1 text-lg font-semibold">
        {t(`จำได้ ${passed}%`, `Recalled ${passed}%`)}
      </p>
      <dl className="my-3 grid grid-cols-4 gap-1 text-sm">
        {RATINGS.map((rating) => (
          <div
            key={rating}
            className={cn('rounded-xl border py-2', RATING_COLORS[rating])}
          >
            <dt>{RATING_NAMES_BY_LOCALE[locale][rating]}</dt>
            <dd className="font-semibold tabular-nums">{counts[rating]}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        {t('นับว่าจำได้เมื่อกด ยาก ดี หรือ ง่าย', 'Hard, Good and Easy count as recalled.')}
      </p>
      {missed.length > 0 && (
        <div className="mt-4">
          {onRetry ? (
            <button
              type="button"
              className={secondaryButton}
              onClick={() => onRetry(missed)}
            >
              {retryLabel}
            </button>
          ) : (
            <Link
              className={secondaryButton}
              to="/app/practice"
              state={{ retry: missed }}
            >
              {retryLabel}
            </Link>
          )}
        </div>
      )}
    </section>
  )
}
