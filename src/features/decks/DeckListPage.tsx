import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronDown,
  ChevronRight,
  ArrowDownUp,
  ChartColumn,
  CalendarDays,
  Shuffle,
  Library,
  Pencil,
  Play,
  Plus,
  Settings,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Seo } from '@/components/Seo'
import { deleteDeck, restoreDeck, updateDeck } from '@/db/repositories'
import { type DeckNode, DECK_SEPARATOR, flattenTree, leafName } from '@/lib/deck-tree'
import { requestPersistentStorage } from '@/lib/backup'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'
import {
  dangerButton,
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { type DeckOverview, loadDeckOverview } from './deck-data'
import { DueCounts, NextStudy } from './DueCounts'
import { getTutorialDeck, installStarterDeck } from './tutorial-deck'
import { timedAsync } from '@/lib/perf'

const COLLAPSED_KEY = 'ebbflow.collapsed-decks'

/** Which parent decks are folded, remembered on this device. */
function useCollapsedDecks(): [ReadonlySet<string>, (id: string) => void] {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]')
      return new Set(
        Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [],
      )
    } catch {
      return new Set()
    }
  })
  const toggle = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]))
      } catch {
        // Storage can be unavailable (private mode); folding still works for this visit.
      }
      return next
    })
  }, [])
  return [collapsed, toggle]
}

export function DeckListPage() {
  const { locale, t } = useT()
  const navigate = useNavigate()
  const now = useNow()
  const overview = useLiveQuery(
    () => timedAsync('decks-load', () => loadDeckOverview(now)),
    [now],
  )
  const [collapsed, toggleCollapsed] = useCollapsedDecks()
  const [startingTutorial, setStartingTutorial] = useState(false)
  const startingTutorialRef = useRef(false)
  const totalDecks = overview?.summaries.size ?? 0

  async function handleStartTutorial() {
    if (startingTutorialRef.current) return
    startingTutorialRef.current = true
    setStartingTutorial(true)
    try {
      const tutorial = getTutorialDeck(locale)
      const { deck, cardCount } = await installStarterDeck(tutorial)
      void requestPersistentStorage()
      void navigate(`/app/decks/${deck.id}/review`)
      toast.success(
        t(`เพิ่มสำรับ "${deck.name}" แล้ว`, `Added "${deck.name}"`),
        t(`เริ่มทบทวนได้เลย ${cardCount} การ์ด`, `Ready to review ${cardCount} cards`),
      )
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t('เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.'),
      )
    } finally {
      startingTutorialRef.current = false
      setStartingTutorial(false)
    }
  }

  return (
    <>
      <Seo
        title={t('สำรับการ์ด', 'Decks')}
        description={t('สำรับแฟลชการ์ด Ebbflow ของคุณ', 'Your Ebbflow flashcard decks')}
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-5 sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            {t('สำรับการ์ด', 'Decks')}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {totalDecks > 0 && (
              <>
                <Link to="/app/practice" className={cn(ghostButton, 'max-sm:px-2')}>
                  <Shuffle className="size-4" aria-hidden="true" />
                  {t('ฝึกเพิ่มเติม', 'Custom study')}
                </Link>
                <Link to="/app/exam" className={cn(ghostButton, 'max-sm:px-2')}>
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {t('วางแผนสอบ', 'Exam plan')}
                </Link>
              </>
            )}
            <Link to="/app/decks/new" className={cn(secondaryButton, 'max-sm:px-3')}>
              <Plus className="size-4" aria-hidden="true" />
              {t('สร้างสำรับใหม่', 'New deck')}
            </Link>
          </div>
        </div>
        <nav
          aria-label={t('เครื่องมือสำรับ', 'Deck tools')}
          className="mt-2 flex flex-wrap gap-x-4 text-sm font-medium text-muted-foreground lg:hidden [&_a]:inline-flex [&_a]:min-h-10 [&_a]:items-center [&_a]:gap-1.5 [&_a:hover]:text-foreground"
        >
          {totalDecks > 0 && (
            <Link to="/app/starter-decks">
              <Library className="size-4" aria-hidden="true" />
              {t('สำรับพร้อมใช้งาน', 'Starter decks')}
            </Link>
          )}
          <Link to="/app/import">
            <ArrowDownUp className="size-4" aria-hidden="true" />
            {t('นำเข้าและสำรองข้อมูล', 'Import & backup')}
          </Link>
          <Link to="/app/stats">
            <ChartColumn className="size-4" aria-hidden="true" />
            {t('สถิติ', 'Statistics')}
          </Link>
        </nav>

        <div className="mt-4 flex flex-col gap-4 sm:mt-6">
          {!overview || totalDecks === 0 ? (
            <div className={cn(panelClass, 'py-8 text-center')}>
              <h2
                aria-live="polite"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {overview
                  ? t('ยังไม่มีสำรับ', 'No decks yet')
                  : t('กำลังโหลดสำรับ…', 'Loading decks…')}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-muted-foreground">
                {t(
                  'เพิ่มสำรับ “รู้จัก Ebbflow ใน 5 ใบ” เพื่อลองทบทวนทันที หรือเลือกจากคลังสำรับพร้อมใช้งาน',
                  'Add "Meet Ebbflow in 5 Cards" to try reviewing right away, or browse the starter decks catalogue.',
                )}
              </p>
              <div className="mt-5 flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={!overview || startingTutorial}
                  onClick={() => void handleStartTutorial()}
                  className={primaryButton}
                >
                  <Play className="size-4" aria-hidden="true" />
                  {startingTutorial
                    ? t('กำลังเพิ่มสำรับสอนใช้งาน…', 'Adding tutorial deck…')
                    : t('เริ่มสำรับสอนใช้งาน 5 ใบ', 'Start 5-card tutorial')}
                </button>
                <div className="flex flex-wrap justify-center gap-2">
                  <Link to="/app/starter-decks" className={ghostButton}>
                    <Library className="size-4" aria-hidden="true" />
                    {t('เลือกสำรับพร้อมใช้งาน', 'Browse starter decks')}
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <ul
              className="flex flex-col gap-4"
              aria-label={t('รายการสำรับ', 'Decks list')}
            >
              {overview.roots.map((node) => (
                <DeckRow
                  key={node.deck.id}
                  node={node}
                  overview={overview}
                  collapsed={collapsed}
                  onToggleCollapsed={toggleCollapsed}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  )
}

function DeckRow({
  node,
  overview,
  collapsed,
  onToggleCollapsed,
}: {
  node: DeckNode
  overview: DeckOverview
  collapsed: ReadonlySet<string>
  onToggleCollapsed: (id: string) => void
}) {
  const { t } = useT()
  const { deck, label, children } = node
  const summary = overview.summaries.get(deck.id)
  const counts = summary?.counts ?? { new: 0, learning: 0, review: 0 }
  const totalCards = summary?.totalCards ?? 0
  const subDeckCount = flattenTree(children).length
  const isCollapsed = collapsed.has(deck.id)
  const renameId = useId()
  const childListId = useId()
  const [mode, setMode] = useState<'view' | 'rename' | 'confirm-delete'>('view')
  const [draftName, setDraftName] = useState(label)
  const [error, setError] = useState<string | null>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)
  const renameTriggerRef = useRef<HTMLButtonElement>(null)
  const deleteTriggerRef = useRef<HTMLButtonElement>(null)
  const cancelDeleteRef = useRef<HTMLButtonElement>(null)
  const returnFocusTargetRef = useRef<'rename' | 'delete' | null>(null)
  const due = counts.new + counts.learning + counts.review

  useEffect(() => {
    if (mode === 'rename') {
      renameInputRef.current?.focus()
    } else if (mode === 'confirm-delete') {
      cancelDeleteRef.current?.focus()
    } else if (returnFocusTargetRef.current === 'rename') {
      returnFocusTargetRef.current = null
      renameTriggerRef.current?.focus()
    } else if (returnFocusTargetRef.current === 'delete') {
      returnFocusTargetRef.current = null
      deleteTriggerRef.current?.focus()
    }
  }, [mode])

  useEffect(() => {
    if (mode === 'view') return
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (!rowRef.current?.contains(document.activeElement)) return
      event.preventDefault()
      if (mode === 'rename') {
        setDraftName(label)
        setError(null)
        returnFocusTargetRef.current = 'rename'
      } else {
        returnFocusTargetRef.current = 'delete'
      }
      setMode('view')
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mode, label])

  function cancelRename() {
    setDraftName(label)
    setError(null)
    returnFocusTargetRef.current = 'rename'
    setMode('view')
  }

  function cancelDelete() {
    returnFocusTargetRef.current = 'delete'
    setMode('view')
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const parent = node.parent?.deck.name
      const name = parent ? `${parent}${DECK_SEPARATOR}${draftName}` : draftName
      const updated = await updateDeck(deck.id, { name })
      setError(null)
      returnFocusTargetRef.current = 'rename'
      setMode('view')
      const newLeaf = leafName(updated.name)
      toast.success(t(`เปลี่ยนชื่อสำรับเป็น "${newLeaf}" แล้ว`, `Renamed deck to "${newLeaf}"`))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.'),
      )
    }
  }

  async function handleDelete() {
    const deletedAt = Date.now()
    try {
      await deleteDeck(deck.id, deletedAt)
      toast.info(t(`ลบสำรับ "${label}" แล้ว`, `Deleted deck "${label}"`), undefined, {
        durationMs: 6000,
        action: {
          label: t('เลิกทำ', 'Undo'),
          onClick: async () => {
            const ok = await restoreDeck(deck.id, deletedAt)
            if (ok) toast.success(t(`กู้คืนสำรับ "${label}" แล้ว`, `Restored deck "${label}"`))
          },
        },
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.'),
      )
    }
  }

  return (
    <li aria-label={label} className="flex flex-col gap-3">
      <div
        ref={rowRef}
        className={cn(panelClass, 'flex min-w-0 flex-col gap-3 sm:gap-4')}
      >
        {mode === 'rename' ? (
          <form
            onSubmit={handleRename}
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor={renameId} className={labelClass}>
                {t('ชื่อสำรับใหม่', 'New deck name')}
              </label>
              <input
                ref={renameInputRef}
                id={renameId}
                className={fieldClass}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                maxLength={120}
                required
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className={primaryButton}>
                {t('บันทึก', 'Save')}
              </button>
              <button type="button" className={secondaryButton} onClick={cancelRename}>
                {t('ยกเลิก', 'Cancel')}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-1">
              {children.length > 0 && (
                <button
                  type="button"
                  className={`${ghostButton} -my-1 -ml-3 px-2`}
                  aria-expanded={!isCollapsed}
                  aria-controls={childListId}
                  aria-label={
                    isCollapsed
                      ? t(`แสดงสำรับย่อยของ ${label}`, `Show subdecks of ${label}`)
                      : t(`ซ่อนสำรับย่อยของ ${label}`, `Hide subdecks of ${label}`)
                  }
                  onClick={() => onToggleCollapsed(deck.id)}
                >
                  {isCollapsed ? (
                    <ChevronRight className="size-5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="size-5" aria-hidden="true" />
                  )}
                </button>
              )}
              <div className="min-w-0">
                <h2
                  className={`font-display font-bold tracking-tight break-words ${node.depth === 0 ? 'text-2xl' : 'text-xl'}`}
                >
                  {label}
                </h2>
                {deck.description && (
                  <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
                    {deck.description}
                  </p>
                )}
                <p className="mt-1 text-xs text-ink-faint">
                  {t(
                    `ทั้งหมด ${totalCards} การ์ด`,
                    `${totalCards} ${totalCards === 1 ? 'card' : 'cards'} total`,
                  )}
                  {subDeckCount > 0 &&
                    t(
                      ` · สำรับย่อย ${subDeckCount} สำรับ`,
                      ` · ${subDeckCount} ${subDeckCount === 1 ? 'subdeck' : 'subdecks'}`,
                    )}
                </p>
              </div>
            </div>
            {due > 0 ? (
              <DueCounts counts={counts} />
            ) : (
              <NextStudy at={summary?.nextStudyAt ?? null} />
            )}
          </div>
        )}

        {mode === 'confirm-delete' ? (
          <div
            role="alertdialog"
            aria-label={t(`ยืนยันการลบสำรับ ${label}`, `Confirm deleting deck ${label}`)}
            className="flex flex-wrap items-center gap-3 rounded-2xl bg-destructive/8 px-4 py-3"
          >
            <p className="text-sm font-medium text-foreground">
              {subDeckCount > 0
                ? t(
                    `ลบสำรับนี้ สำรับย่อย ${subDeckCount} สำรับ และการ์ดทั้งหมด ${totalCards} ใบ? ประวัติการทบทวนจะถูกลบด้วย`,
                    `Delete this deck, ${subDeckCount} subdecks, and all ${totalCards} cards? Review history will also be removed.`,
                  )
                : t(
                    `ลบสำรับนี้และการ์ดทั้งหมด ${totalCards} ใบ? ประวัติการทบทวนจะถูกลบด้วย`,
                    `Delete this deck and all ${totalCards} cards? Review history will also be removed.`,
                  )}
            </p>
            <button type="button" className={dangerButton} onClick={handleDelete}>
              {t('ยืนยันลบ', 'Confirm delete')}
            </button>
            <button
              ref={cancelDeleteRef}
              type="button"
              className={ghostButton}
              onClick={cancelDelete}
            >
              {t('ยกเลิก', 'Cancel')}
            </button>
          </div>
        ) : (
          mode === 'view' && (
            <div className="flex flex-wrap items-center gap-2">
              {totalCards > 0 && (
                <Link
                  to={
                    due > 0
                      ? `/app/decks/${deck.id}/review`
                      : `/app/practice?deck=${encodeURIComponent(deck.id)}`
                  }
                  className={primaryButton}
                >
                  <Play className="size-4" aria-hidden="true" />
                  {due > 0
                    ? t('เริ่มทบทวน', 'Study now')
                    : t('ฝึกสำรับนี้', 'Practise this deck')}
                </Link>
              )}
              <Link
                to={`/app/decks/${deck.id}`}
                className={totalCards ? secondaryButton : primaryButton}
              >
                <Plus className="size-4" aria-hidden="true" />
                {t('เพิ่มการ์ด', 'Add cards')}
              </Link>
              <span className="flex-1 max-sm:hidden" />
              <div className="flex flex-wrap items-center max-sm:w-full max-sm:justify-between max-sm:border-t max-sm:border-border max-sm:pt-1">
                <Link
                  to={`/app/decks/${deck.id}/options`}
                  className={ghostButton}
                  aria-label={t(`ตั้งค่า สำรับ ${label}`, `Options for deck ${label}`)}
                >
                  <Settings className="size-3.5" aria-hidden="true" />
                  {t('ตั้งค่า', 'Options')}
                </Link>
                <button
                  ref={renameTriggerRef}
                  type="button"
                  className={ghostButton}
                  onClick={() => {
                    setDraftName(label)
                    returnFocusTargetRef.current = null
                    setMode('rename')
                  }}
                  aria-label={t(`เปลี่ยนชื่อ สำรับ ${label}`, `Rename deck ${label}`)}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  {t('เปลี่ยนชื่อ', 'Rename')}
                </button>
                <button
                  ref={deleteTriggerRef}
                  type="button"
                  className={cn(ghostButton, 'text-destructive hover:text-destructive')}
                  onClick={() => {
                    returnFocusTargetRef.current = null
                    setMode('confirm-delete')
                  }}
                  aria-label={t(`ลบ สำรับ ${label}`, `Delete deck ${label}`)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  {t('ลบ', 'Delete')}
                </button>
              </div>
            </div>
          )
        )}

        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </div>
      {children.length > 0 && !isCollapsed && (
        <ul
          id={childListId}
          aria-label={t(`สำรับย่อยของ ${label}`, `Subdecks of ${label}`)}
          className={cn(
            'flex min-w-0 flex-col gap-3 border-l-2 border-border',
            node.depth < 3 && 'ml-1 pl-2 sm:ml-4 sm:pl-4',
          )}
        >
          {children.map((child) => (
            <DeckRow
              key={child.deck.id}
              node={child}
              overview={overview}
              collapsed={collapsed}
              onToggleCollapsed={onToggleCollapsed}
            />
          ))}
        </ul>
      )}
    </li>
  )
}
