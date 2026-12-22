import { useLiveQuery } from 'dexie-react-hooks'
import { Info, Shuffle, Undo2 } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router'
import { Select } from '@/components/ui/select'
import { Seo } from '@/components/Seo'
import type { Card, Rating } from '@/db/types'
import { AppPage } from '@/features/app-shell/AppPage'
import {
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
  studyPageClass,
} from '@/features/app-shell/styles'
import { CardInfoDialog } from '@/features/cards/CardInfoDialog'
import {
  CardView,
  ReviewProgress,
  SessionSummary,
  StudyKeys,
} from '@/features/review/ReviewPage'
import { useRecall } from '@/features/stats/stats-data'
import { buildDeckTree, displayDeckName } from '@/lib/deck-tree'
import { useT } from '@/lib/i18n'
import { MINUTE_MS } from '@/lib/time'
import { useNow } from '@/lib/use-now'
import { DeckPicker } from './DeckPicker'
import { type Answer, practiceCandidates, sampleCards } from './practice'
import { loadPracticeData, selectedGroups } from './study-data'

type Data = Awaited<ReturnType<typeof loadPracticeData>>
type Round = { cards: Card[]; data: Data; started: number; deadline: number }

export function PracticePage() {
  const { t } = useT()
  const [params] = useSearchParams()
  const { state } = useLocation()
  const now = useNow()
  const data = useLiveQuery(() => loadPracticeData(now), [now])
  const title = t('ฝึกเพิ่มเติม', 'Custom study')
  return (
    <>
      <Seo
        title={title}
        description={t('ฝึกการ์ดโดยไม่เปลี่ยนวันทบทวน', 'Practise without rescheduling cards')}
        noindex
      />
      {!data?.decks.length ? (
        <AppPage title={title} back className="gap-4 sm:gap-6">
          {!data ? (
            <p aria-busy="true">{t('กำลังโหลด…', 'Loading…')}</p>
          ) : (
            <Link to="/app" className={secondaryButton + ' self-start'}>
              {t('เพิ่มสำรับก่อนเริ่มฝึก', 'Add a deck to start practising')}
            </Link>
          )}
        </AppPage>
      ) : (
        <PracticeSetup
          data={data}
          now={now}
          initialDeck={params.get('deck')}
          retry={Array.isArray(state?.retry) ? state.retry : []}
        />
      )}
    </>
  )
}

function PracticeSetup({
  data,
  now,
  initialDeck,
  retry,
}: {
  data: Data
  now: number
  initialDeck: string | null
  retry: string[]
}) {
  const { t } = useT()
  const [decks, setDecks] = useState(() =>
    initialDeck ? [initialDeck] : buildDeckTree(data.decks).map((node) => node.deck.id),
  )
  const [tag, setTag] = useState('')
  const [mode, setMode] = useState<'all' | 'weak' | 'missed' | 'risk'>('all')
  const [count, setCount] = useState('20')
  const [minutes, setMinutes] = useState(0)
  const [round, setRound] = useState<Round | null>(() => {
    if (!retry.length) return null
    const ids = new Set(retry)
    const cards = practiceCandidates(data.cards, data.logs, now).all.filter(
      (card) => ids.has(card.id) && data.notes.has(card.noteId),
    )
    return cards.length ? { data, cards, started: Date.now(), deadline: Infinity } : null
  })
  const recall = useRecall(mode === 'risk' && !round ? data : undefined, now)
  const pool = useMemo(() => {
    const scope = new Set(selectedGroups(data.decks, decks).flatMap((group) => group.ids))
    const cards = data.cards.filter(
      (card) => scope.has(card.deckId) && data.notes.has(card.noteId),
    )
    const candidates = practiceCandidates(cards, data.logs, now)
    const tags = [
      ...new Set(candidates.all.flatMap((card) => data.notes.get(card.noteId)!.tags)),
    ].toSorted()
    const matches =
      mode === 'risk'
        ? candidates.all.filter(
            (card) =>
              card.lastReview !== null &&
              recall &&
              recall(card) < data.configByDeck.get(card.deckId)!.desiredRetention,
          )
        : candidates[mode]
    return {
      tags,
      matches: tag
        ? matches.filter((card) => data.notes.get(card.noteId)!.tags.includes(tag))
        : matches,
    }
  }, [data, decks, mode, now, recall, tag])

  function start(cards: Card[], time: number) {
    const started = Date.now()
    setRound({
      data,
      cards,
      started,
      deadline: time ? started + time * MINUTE_MS : Infinity,
    })
  }

  if (round)
    return (
      <PracticeRound
        key={round.started}
        round={round}
        onExit={() => setRound(null)}
        onRetry={(ids) => {
          const missed = new Set(ids)
          start(
            round.cards.filter((card) => missed.has(card.id)),
            0,
          )
        }}
      />
    )
  const limit = count === '' ? pool.matches.length : Number(count)
  const total =
    Number.isInteger(limit) && limit > 0 ? Math.min(limit, pool.matches.length) : 0
  const loading = mode === 'risk' && !recall
  return (
    <AppPage title={t('ฝึกเพิ่มเติม', 'Custom study')} back>
      <p className="mt-2 text-muted-foreground">
        {t(
          'สุ่มการ์ดไม่ซ้ำในแต่ละรอบ ผลฝึกจะไม่เปลี่ยนตาราง FSRS หรือสถิติการทบทวน',
          'Each card appears once per round. Practice leaves your FSRS schedule and review statistics unchanged.',
        )}
      </p>
      <form
        className={panelClass + ' mt-4 grid grid-cols-1 gap-5 sm:mt-6'}
        onSubmit={(event) => {
          event.preventDefault()
          if (total && !loading) start(sampleCards(pool.matches, total), minutes)
        }}
      >
        <DeckPicker
          decks={data.decks}
          selected={decks}
          onChange={(ids) => {
            setDecks(ids)
            setTag('')
          }}
        />
        <div>
          <label htmlFor="practice-mode" className={labelClass}>
            {t('เลือกการ์ด', 'Cards to practise')}
          </label>
          <Select
            id="practice-mode"
            className="mt-2"
            value={mode}
            onValueChange={(value) => setMode(value as typeof mode)}
            options={[
              { value: 'all', label: t('สุ่มจากทุกใบ', 'All cards') },
              { value: 'missed', label: t('กด “อีกครั้ง” วันนี้', 'Rated Again today') },
              {
                value: 'weak',
                label: t('พลาดบ่อย (ลืมอย่างน้อย 2 ครั้ง)', 'Weak cards (at least 2 lapses)'),
              },
              {
                value: 'risk',
                label: t('ใกล้ลืม (โอกาสจำได้ต่ำกว่าเป้า)', 'At risk (recall below target)'),
              },
            ]}
          />
        </div>
        {pool.tags.length > 0 && (
          <div>
            <label htmlFor="practice-tag" className={labelClass}>
              {t('แท็ก', 'Tag')}
            </label>
            <Select
              id="practice-tag"
              className="mt-2"
              value={tag}
              onValueChange={setTag}
              options={[
                { value: '', label: t('ทุกแท็ก', 'All tags') },
                ...pool.tags.map((value) => ({ value, label: value })),
              ]}
            />
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            {t('จำนวนการ์ดสูงสุด', 'Card limit')}
            <input
              className={fieldClass + ' mt-2'}
              type="number"
              min="1"
              step="1"
              placeholder={t('ทุกใบ', 'All cards')}
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </label>
          <div>
            <label htmlFor="practice-time" className={labelClass}>
              {t('เวลาฝึก', 'Time limit')}
            </label>
            <Select
              id="practice-time"
              className="mt-2"
              value={String(minutes)}
              onValueChange={(value) => setMinutes(Number(value))}
              options={[
                { value: '0', label: t('ไม่จำกัดเวลา', 'No time limit') },
                ...[1, 5, 10, 15, 30].map((n) => ({
                  value: String(n),
                  label: t(`${n} นาที`, `${n} min`),
                })),
              ]}
            />
          </div>
        </div>
        <output className="text-sm text-muted-foreground">
          {loading
            ? t('กำลังคำนวณ…', 'Calculating…')
            : pool.matches.length
              ? t(
                  `พบ ${pool.matches.length} ใบ · เว้นจำนวนว่างไว้เพื่อฝึกทุกใบ`,
                  `${pool.matches.length} available · Leave the limit blank for all cards.`,
                )
              : t(
                  'ไม่พบการ์ด ลองเปลี่ยนสำรับหรือตัวกรอง',
                  'No matching cards. Try other decks or filters.',
                )}
        </output>
        <button disabled={!total || loading} className={primaryButton}>
          <Shuffle className="size-4" aria-hidden="true" />
          {t(`เริ่มฝึก ${total} ใบ`, `Start practice (${total})`)}
        </button>
      </form>
    </AppPage>
  )
}

function PracticeRound({
  round,
  onExit,
  onRetry,
}: {
  round: Round
  onExit: () => void
  onRetry: (ids: string[]) => void
}) {
  const { t } = useT()
  const { data, cards, deadline } = round
  const setPractising = useOutletContext<((active: boolean) => void) | null>()
  useLayoutEffect(() => {
    setPractising?.(true)
    return () => setPractising?.(false)
  }, [setPractising])
  const [answers, setAnswers] = useState<Answer[]>([])
  const [revealed, setRevealed] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [finished, setFinished] = useState(false)
  const shown = useRef(round.started)
  const interacted = useRef(true)
  const now = useNow(1000)
  const expired = !finished && now >= deadline
  const current = expired || finished ? null : (cards[answers.length] ?? null)
  const canUndo = answers.length > 0 && !expired && !finished
  const seconds = Math.ceil((deadline - now) / 1000)

  function rate(rating: Rating) {
    const time = Date.now()
    if (!current || !revealed || time >= deadline) return
    setAnswers([
      ...answers,
      { cardId: current.id, rating, durationMs: Math.max(0, time - shown.current) },
    ])
    shown.current = time
    setRevealed(false)
  }
  function undo() {
    if (!canUndo) return
    setAnswers(answers.slice(0, -1))
    shown.current = Date.now()
    setRevealed(false)
  }
  return (
    <section className={studyPageClass}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold sm:text-2xl">
          {t('ฝึกเพิ่มเติม', 'Custom study')}
        </h1>
        <div className="flex items-center">
          {current && Number.isFinite(deadline) && (
            <span role="timer" className="font-mono">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </span>
          )}
          {current && (
            <button
              type="button"
              className={ghostButton}
              onClick={() => setInfoOpen(true)}
              aria-label={t('ข้อมูลการ์ด', 'Card info')}
            >
              <Info className="size-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className={ghostButton}
            onClick={undo}
            disabled={!canUndo}
            aria-label={t('เลิกทำ', 'Undo')}
          >
            <Undo2 className="size-4" aria-hidden="true" />
          </button>
          {current && (
            <button
              className={ghostButton}
              type="button"
              onClick={() => (answers.length ? setFinished(true) : onExit())}
            >
              {t('จบรอบ', 'End round')}
            </button>
          )}
        </div>
      </header>
      {current ? (
        <>
          <p className="truncate text-sm text-muted-foreground">
            {displayDeckName(data.decks.find((deck) => deck.id === current.deckId)!.name)}{' '}
            · {t('ไม่เปลี่ยนตาราง FSRS', 'FSRS unchanged')}
          </p>
          <ReviewProgress
            done={answers.length}
            remaining={cards.length - answers.length}
            practice
          />
          <CardView
            key={current.id}
            card={current}
            note={data.notes.get(current.noteId)}
            autoplay={data.configByDeck.get(current.deckId)?.autoplayAudio !== false}
            revealed={revealed}
            previews={null}
            hasInteractedRef={interacted}
            onReveal={() => setRevealed(true)}
            onRate={rate}
          />
        </>
      ) : (
        <div className={panelClass + ' mt-5 text-center'}>
          <h2 className="font-display text-2xl font-bold">
            {expired && answers.length < cards.length
              ? t('หมดเวลาฝึก', 'Time is up')
              : t('จบรอบฝึกแล้ว', 'Practice complete')}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              'ตารางทบทวนและสถิติเดิมไม่เปลี่ยนแปลง',
              'Your schedule and statistics are unchanged.',
            )}
          </p>
          <SessionSummary answers={answers} onRetry={onRetry} />
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={onExit} className={primaryButton}>
              {t('ตั้งค่ารอบใหม่', 'Set up another round')}
            </button>
            <Link to="/app" className={secondaryButton}>
              {t('กลับไปที่สำรับการ์ด', 'Back to decks')}
            </Link>
          </div>
        </div>
      )}
      <StudyKeys
        current={current}
        revealed={revealed}
        handleReveal={() => setRevealed(true)}
        handleRate={rate}
        handleUndo={undo}
        canUndo={canUndo}
        setInfoOpen={setInfoOpen}
      />
      <CardInfoDialog
        cardId={infoOpen && current ? current.id : null}
        onClose={() => setInfoOpen(false)}
      />
    </section>
  )
}
