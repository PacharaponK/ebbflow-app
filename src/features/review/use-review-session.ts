import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getDeckConfig,
  listDecks,
  listNotesByDeck,
  recordReview,
  type UndoEntry,
  undoReview,
} from '@/db/repositories'
import type { Card, Deck, DeckConfig, ID, Note, Rating, ReviewLog } from '@/db/types'
import { listCardsInDecks, listTodayLogsInDecks } from '@/features/decks/deck-data'
import { subtreeIds } from '@/lib/deck-tree'
import { examPace } from '@/features/study/exam'
import { LEARN_AHEAD_MS } from '@/scheduler/defaults'
import { getScheduler } from '@/scheduler/fsrs'
import { buildQueue, type Queue, type QueueOrder } from '@/scheduler/queue'
import type { PreviewOutcome, Scheduler } from '@/scheduler/types'
import { measure, timed, timedAsync } from '@/lib/perf'
import { t } from '@/lib/i18n'

const MAX_UNDO = 20
const MAX_TIMEOUT_MS = 2 ** 31 - 1

interface SessionData {
  deck: Deck
  config: DeckConfig
  cards: Card[]
  notes: Map<ID, Note>
  todayLogs: ReviewLog[]
  initialLogCount: number
  /** Each deck's scheduler: a card is scheduled with its own deck's settings. */
  mutedDecks: Set<ID>
  schedulers: Map<ID, Scheduler>
}

function schedulerFor(data: SessionData, card: Card): Scheduler {
  const scheduler = data.schedulers.get(card.deckId) ?? data.schedulers.get(data.deck.id)
  if (!scheduler) throw new Error(t('ไม่พบการตั้งค่าของสำรับ', 'Deck settings not found'))
  return scheduler
}

export interface ReviewSession {
  /** undefined while loading, null when the deck does not exist. */
  data: SessionData | null | undefined
  error: string | null
  queue: Queue | null
  current: Card | null
  previews: Record<Rating, PreviewOutcome> | null
  revealed: boolean
  sessionNow: number
  canUndo: boolean
  shuffled: boolean
  reveal: () => void
  rate: (rating: Rating) => Promise<void>
  undo: () => Promise<void>
  toggleShuffle: () => void
}

/** Loads a deck for review, together with the decks inside it. */
async function loadSession(deckId: ID): Promise<SessionData | null> {
  const decks = await listDecks()
  const deck = decks.find((item) => item.id === deckId)
  if (!deck) return null
  const ids = subtreeIds(decks, deckId)
  const scope = decks.filter((item) => ids.includes(item.id))
  const now = Date.now()
  const mutedDecks = new Set<ID>()
  const [config, cards, notes, todayLogs, schedulers] = await Promise.all([
    getDeckConfig(deck.configId, now),
    listCardsInDecks(ids),
    Promise.all(ids.map((id) => listNotesByDeck(id))).then((lists) => lists.flat()),
    listTodayLogsInDecks(ids, now),
    Promise.all(
      scope.map(async (item) => {
        const itemConfig = await getDeckConfig(item.configId, now)
        if (itemConfig.autoplayAudio === false) mutedDecks.add(item.id)
        return [item.id, await getScheduler(itemConfig)] as const
      }),
    ),
  ])
  return {
    deck,
    config,
    cards,
    notes: new Map(notes.map((note) => [note.id, note])),
    todayLogs,
    initialLogCount: todayLogs.length,
    mutedDecks,
    schedulers: new Map(schedulers),
  }
}

function replaceCard(cards: readonly Card[], next: Card): Card[] {
  return cards.map((card) => (card.id === next.id ? next : card))
}

/**
 * One review session for a deck. Cards and today's logs are loaded once and then updated
 * from the result of each transaction, so the queue never shows an already-answered card.
 */
export function useReviewSession(deckId: ID, exam?: number): ReviewSession {
  const [data, setData] = useState<SessionData | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [sessionNow, setSessionNow] = useState(() => Date.now())
  const [revealed, setRevealed] = useState(false)
  /** When the answer was shown: the button labels are worked out for that moment. */
  const [revealedAt, setRevealedAt] = useState(0)
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([])
  /** After an undo, the restored card is shown next even if others would come first. */
  const [priorityId, setPriorityId] = useState<ID | null>(null)
  /** Session-only shuffle override: null follows the deck's saved card-order options. */
  const [shuffleOverride, setShuffleOverride] = useState<boolean | null>(null)
  const pendingSync = useRef(false)
  const busyRef = useRef(false)
  /** When the current card was shown; reset whenever the next card appears. */
  const shownAtRef = useRef(0)
  /** When the last answer was given, until the next card is on screen. */
  const answerStartRef = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    timedAsync('review-load', () => loadSession(deckId)).then(
      (loaded) => {
        if (cancelled) return
        const now = Date.now()
        shownAtRef.current = now
        setData(loaded)
        setSessionNow(now)
      },
      (err: unknown) => {
        if (cancelled) return
        setError(
          err instanceof Error
            ? err.message
            : t('โหลดเซสชันไม่สำเร็จ', 'Could not load review session'),
        )
        setData(null)
      },
    )
    return () => {
      cancelled = true
    }
  }, [deckId])

  const queueOrder = useMemo<QueueOrder>(() => {
    if (shuffleOverride === true) return { new: 'random', review: 'random' }
    if (shuffleOverride === false) return { new: 'sequential', review: 'due' }
    return {
      new: data?.config.newCardOrder,
      review: data?.config.reviewCardOrder,
    }
  }, [data, shuffleOverride])

  const shuffled = queueOrder.new === 'random' || queueOrder.review === 'random'

  const queue = useMemo(
    () =>
      data
        ? timed('queue', () =>
            buildQueue({
              cards: data.cards,
              todayLogs: data.todayLogs,
              limits:
                exam === undefined
                  ? data.config
                  : {
                      reviewsPerDay: data.config.reviewsPerDay,
                      newPerDay: examPace(
                        data.cards,
                        data.todayLogs,
                        sessionNow,
                        exam,
                        data.config.newPerDay,
                      ).limit,
                    },
              order: queueOrder,
              now: sessionNow,
            }),
          )
        : null,
    [data, queueOrder, sessionNow, exam],
  )

  const current = useMemo(() => {
    if (!queue) return null
    const prioritized = priorityId
      ? queue.cards.find((c) => c.id === priorityId)
      : undefined
    return prioritized ?? queue.cards[0] ?? null
  }, [queue, priorityId])

  // The whole answer: saving it, rebuilding the queue and drawing the next card.
  useEffect(() => {
    if (answerStartRef.current === null) return
    measure('answer', answerStartRef.current)
    answerStartRef.current = null
    // current: runs when the next card is committed, which is the moment being timed.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [current])

  const previews = useMemo(
    () =>
      current && data
        ? schedulerFor(data, current).preview(current, revealed ? revealedAt : sessionNow)
        : null,
    [current, data, sessionNow, revealed, revealedAt],
  )

  // Back on the tab (e.g. the next morning): rebuild the queue for the current time, so a
  // new day's cards appear. Not while an answer is showing, so the card stays put.
  useEffect(() => {
    if (revealed) return
    function onVisible() {
      if (document.visibilityState !== 'visible') return
      const now = Date.now()
      shownAtRef.current = now
      setSessionNow(now)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [revealed])

  // Nothing to show but a learning card comes due later today: wake up when it does.
  useEffect(() => {
    if (!queue || queue.cards.length > 0 || queue.nextLearningDue === null) return
    const wait = queue.nextLearningDue - LEARN_AHEAD_MS - Date.now()
    const id = setTimeout(
      () => {
        const now = Date.now()
        shownAtRef.current = now
        setSessionNow(now)
      },
      Math.min(Math.max(0, wait) + 50, MAX_TIMEOUT_MS),
    )
    return () => clearTimeout(id)
  }, [queue])

  const reveal = useCallback(() => {
    if (!current) return
    setRevealedAt(Date.now())
    setRevealed(true)
  }, [current])

  const rate = useCallback(
    async (rating: Rating) => {
      if (busyRef.current || !data || !current || !revealed) return
      busyRef.current = true
      try {
        const now = Date.now()
        answerStartRef.current = performance.now()
        const result = await timedAsync('answer-save', () =>
          recordReview({
            card: current,
            rating,
            scheduler: schedulerFor(data, current),
            now,
            durationMs: now - shownAtRef.current,
          }),
        )
        setData((prev) =>
          prev
            ? {
                ...prev,
                cards: replaceCard(prev.cards, result.card),
                todayLogs: [...prev.todayLogs, result.log],
              }
            : prev,
        )
        pendingSync.current = true
        setUndoStack((stack) => [...stack, result.undo].slice(-MAX_UNDO))
        setPriorityId(null)
        setRevealed(false)
        shownAtRef.current = Date.now()
        setSessionNow(now)
        setError(null)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : t('บันทึกคำตอบไม่สำเร็จ', 'Could not save your answer'),
        )
      } finally {
        busyRef.current = false
      }
    },
    [data, current, revealed],
  )

  useEffect(() => {
    if (!current && pendingSync.current) {
      pendingSync.current = false
      window.dispatchEvent(new Event('ebbflow:review-complete'))
    }
  }, [current])
  useEffect(
    () => () => {
      if (pendingSync.current) window.dispatchEvent(new Event('ebbflow:review-complete'))
    },
    [],
  )

  const undo = useCallback(async () => {
    const entry = undoStack.at(-1)
    if (busyRef.current || !entry) return
    busyRef.current = true
    try {
      await undoReview(entry)
      pendingSync.current = true
      setData((prev) =>
        prev
          ? {
              ...prev,
              cards: replaceCard(prev.cards, entry.cardBefore),
              todayLogs: prev.todayLogs.filter((log) => log.id !== entry.logId),
            }
          : prev,
      )
      setUndoStack((stack) => stack.slice(0, -1))
      setPriorityId(entry.cardBefore.id)
      setRevealed(false)
      const now = Date.now()
      shownAtRef.current = now
      setSessionNow(now)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('เลิกทำไม่สำเร็จ', 'Could not undo'))
    } finally {
      busyRef.current = false
    }
  }, [undoStack])

  const toggleShuffle = useCallback(() => {
    setShuffleOverride(!shuffled)
    if (revealed && current) {
      // Keep the flipped card on screen until rated; the next card follows the new order.
      setPriorityId(current.id)
    } else {
      setPriorityId(null)
      shownAtRef.current = Date.now()
    }
  }, [shuffled, revealed, current])

  return {
    data,
    error,
    queue,
    current,
    previews,
    revealed,
    sessionNow,
    canUndo: undoStack.length > 0,
    shuffled,
    reveal,
    rate,
    undo,
    toggleShuffle,
  }
}
