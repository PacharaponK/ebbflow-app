import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getDeck,
  getDeckConfig,
  listCardsByDeck,
  listNotesByDeck,
  listTodayLogsByDeck,
  recordReview,
  type UndoEntry,
  undoReview,
} from '@/db/repositories'
import type { Card, Deck, DeckConfig, ID, Note, Rating, ReviewLog } from '@/db/types'
import { LEARN_AHEAD_MS } from '@/scheduler/defaults'
import { getScheduler } from '@/scheduler/fsrs'
import { buildQueue, type Queue } from '@/scheduler/queue'
import type { PreviewOutcome, Scheduler } from '@/scheduler/types'

const MAX_UNDO = 20
const MAX_TIMEOUT_MS = 2 ** 31 - 1

interface SessionData {
  deck: Deck
  config: DeckConfig
  cards: Card[]
  notes: Map<ID, Note>
  todayLogs: ReviewLog[]
  scheduler: Scheduler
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
  reveal: () => void
  rate: (rating: Rating) => Promise<void>
  undo: () => Promise<void>
}

async function loadSession(deckId: ID): Promise<SessionData | null> {
  const deck = await getDeck(deckId)
  if (!deck) return null
  const now = Date.now()
  const [config, cards, notes, todayLogs] = await Promise.all([
    getDeckConfig(deck.configId, now),
    listCardsByDeck(deckId),
    listNotesByDeck(deckId),
    listTodayLogsByDeck(deckId, now),
  ])
  const scheduler = await getScheduler(config)
  return {
    deck,
    config,
    cards,
    notes: new Map(notes.map((note) => [note.id, note])),
    todayLogs,
    scheduler,
  }
}

function replaceCard(cards: readonly Card[], next: Card): Card[] {
  return cards.map((card) => (card.id === next.id ? next : card))
}

/**
 * One review session for a deck. Cards and today's logs are loaded once and then updated
 * from the result of each transaction, so the queue never shows an already-answered card.
 */
export function useReviewSession(deckId: ID): ReviewSession {
  const [data, setData] = useState<SessionData | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [sessionNow, setSessionNow] = useState(() => Date.now())
  const [revealed, setRevealed] = useState(false)
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([])
  /** After an undo, the restored card is shown next even if others would come first. */
  const [priorityId, setPriorityId] = useState<ID | null>(null)
  const busyRef = useRef(false)
  /** When the current card was shown; reset whenever the next card appears. */
  const shownAtRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    loadSession(deckId).then(
      (loaded) => {
        if (cancelled) return
        const now = Date.now()
        shownAtRef.current = now
        setData(loaded)
        setSessionNow(now)
      },
      (err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'โหลดเซสชันไม่สำเร็จ')
        setData(null)
      },
    )
    return () => {
      cancelled = true
    }
  }, [deckId])

  const queue = useMemo(
    () =>
      data
        ? buildQueue({
            cards: data.cards,
            todayLogs: data.todayLogs,
            limits: data.config,
            now: sessionNow,
          })
        : null,
    [data, sessionNow],
  )

  const current = useMemo(() => {
    if (!queue) return null
    const prioritized = priorityId
      ? queue.cards.find((c) => c.id === priorityId)
      : undefined
    return prioritized ?? queue.cards[0] ?? null
  }, [queue, priorityId])

  const previews = useMemo(
    () => (current && data ? data.scheduler.preview(current, sessionNow) : null),
    [current, data, sessionNow],
  )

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
    if (current) setRevealed(true)
  }, [current])

  const rate = useCallback(
    async (rating: Rating) => {
      if (busyRef.current || !data || !current || !revealed) return
      busyRef.current = true
      try {
        const now = Date.now()
        const result = await recordReview({
          card: current,
          rating,
          scheduler: data.scheduler,
          now,
          durationMs: now - shownAtRef.current,
        })
        setData((prev) =>
          prev
            ? {
                ...prev,
                cards: replaceCard(prev.cards, result.card),
                todayLogs: [...prev.todayLogs, result.log],
              }
            : prev,
        )
        setUndoStack((stack) => [...stack, result.undo].slice(-MAX_UNDO))
        setPriorityId(null)
        setRevealed(false)
        shownAtRef.current = Date.now()
        setSessionNow(now)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'บันทึกคำตอบไม่สำเร็จ')
      } finally {
        busyRef.current = false
      }
    },
    [data, current, revealed],
  )

  const undo = useCallback(async () => {
    const entry = undoStack.at(-1)
    if (busyRef.current || !entry) return
    busyRef.current = true
    try {
      await undoReview(entry)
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
      setError(err instanceof Error ? err.message : 'เลิกทำไม่สำเร็จ')
    } finally {
      busyRef.current = false
    }
  }, [undoStack])

  return {
    data,
    error,
    queue,
    current,
    previews,
    revealed,
    sessionNow,
    canUndo: undoStack.length > 0,
    reveal,
    rate,
    undo,
  }
}
