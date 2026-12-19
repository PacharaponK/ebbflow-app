import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronDown,
  ChevronRight,
  ArrowDownUp,
  ChartColumn,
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
import { DueCounts } from './DueCounts'
import { installStarterDeck, TUTORIAL_DECK } from './starter-decks'
import { timedAsync } from '@/lib/perf'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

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
      const { deck, cardCount } = await installStarterDeck(TUTORIAL_DECK)
      void requestPersistentStorage()
      void navigate(`/app/decks/${deck.id}/review`)
      toast.success(`เพิ่มสำรับ "${deck.name}" แล้ว`, `เริ่มทบทวนได้เลย ${cardCount} การ์ด`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      startingTutorialRef.current = false
      setStartingTutorial(false)
    }
  }

  return (
    <>
      <Seo title="สำรับการ์ด" description="สำรับแฟลชการ์ด Ebbflow ของคุณ" noindex />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
              สำรับการ์ด
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/app/stats" className={secondaryButton}>
              <ChartColumn className="size-4" aria-hidden="true" />
              สถิติ
            </Link>
            <Link to="/app/import" className={secondaryButton}>
              <ArrowDownUp className="size-4" aria-hidden="true" />
              นำเข้าและสำรองข้อมูล
            </Link>
            {totalDecks > 0 && (
              <Link to="/app/starter-decks" className={secondaryButton}>
                <Library className="size-4" aria-hidden="true" />
                สำรับพร้อมใช้งาน
              </Link>
            )}
            <Link
              to="/app/decks/new"
              className={totalDecks > 0 ? primaryButton : secondaryButton}
            >
              <Plus className="size-4" aria-hidden="true" />
              สร้างสำรับใหม่
            </Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4">
          {!overview || totalDecks === 0 ? (
            <div className={`${panelClass} text-center`}>
              <h2
                aria-live="polite"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {overview ? 'ยังไม่มีสำรับ' : 'กำลังโหลดสำรับ…'}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-muted-foreground">
                เพิ่มสำรับ “รู้จัก Ebbflow ใน 5 ใบ” เพื่อลองทบทวนทันที หรือเลือกจากคลังสำรับพร้อมใช้งาน
              </p>
              <div className="mt-6 flex flex-col items-center gap-3">
                <button
                  type="button"
                  disabled={!overview || startingTutorial}
                  onClick={() => void handleStartTutorial()}
                  className={primaryButton}
                >
                  <Play className="size-4" aria-hidden="true" />
                  {startingTutorial ? 'กำลังเพิ่มสำรับสอนใช้งาน…' : 'เริ่มสำรับสอนใช้งาน 5 ใบ'}
                </button>
                <div className="flex flex-wrap justify-center gap-2">
                  <Link to="/app/starter-decks" className={ghostButton}>
                    <Library className="size-4" aria-hidden="true" />
                    เลือกสำรับพร้อมใช้งาน
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-4" aria-label="รายการสำรับ">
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
      toast.success(`เปลี่ยนชื่อสำรับเป็น "${leafName(updated.name)}" แล้ว`)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function handleDelete() {
    const deletedAt = Date.now()
    try {
      await deleteDeck(deck.id, deletedAt)
      toast.info(`ลบสำรับ "${label}" แล้ว`, undefined, {
        durationMs: 6000,
        action: {
          label: 'เลิกทำ',
          onClick: async () => {
            const ok = await restoreDeck(deck.id, deletedAt)
            if (ok) toast.success(`กู้คืนสำรับ "${label}" แล้ว`)
          },
        },
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <li aria-label={label} className="flex flex-col gap-3">
      <div
        ref={rowRef}
        className={cn(panelClass, 'flex flex-col gap-4', node.depth > 0 && 'p-5 sm:p-6')}
      >
        {mode === 'rename' ? (
          <form
            onSubmit={handleRename}
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor={renameId} className={labelClass}>
                ชื่อสำรับใหม่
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
                บันทึก
              </button>
              <button type="button" className={secondaryButton} onClick={cancelRename}>
                ยกเลิก
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-1">
              {children.length > 0 && (
                <button
                  type="button"
                  className={`${ghostButton} -my-1 -ml-3 px-2`}
                  aria-expanded={!isCollapsed}
                  aria-controls={childListId}
                  aria-label={`${isCollapsed ? 'แสดง' : 'ซ่อน'}สำรับย่อยของ ${label}`}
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
                  <p className="mt-1 text-sm text-muted-foreground">{deck.description}</p>
                )}
                <p className="mt-1 text-xs text-ink-faint">
                  ทั้งหมด {totalCards} การ์ด
                  {subDeckCount > 0 && ` · สำรับย่อย ${subDeckCount} สำรับ`}
                </p>
              </div>
            </div>
            <DueCounts counts={counts} />
          </div>
        )}

        {mode === 'confirm-delete' ? (
          <div
            role="alertdialog"
            aria-label={`ยืนยันการลบสำรับ ${label}`}
            className="flex flex-wrap items-center gap-3 rounded-2xl bg-destructive/8 px-4 py-3"
          >
            <p className="text-sm font-medium text-foreground">
              {subDeckCount > 0
                ? `ลบสำรับนี้ สำรับย่อย ${subDeckCount} สำรับ และการ์ดทั้งหมด ${totalCards} ใบ?`
                : `ลบสำรับนี้และการ์ดทั้งหมด ${totalCards} ใบ?`}{' '}
              ประวัติการทบทวนจะถูกลบด้วย
            </p>
            <button type="button" className={dangerButton} onClick={handleDelete}>
              ยืนยันลบ
            </button>
            <button
              ref={cancelDeleteRef}
              type="button"
              className={ghostButton}
              onClick={cancelDelete}
            >
              ยกเลิก
            </button>
          </div>
        ) : (
          mode === 'view' && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/app/decks/${deck.id}/review`}
                className={due > 0 ? primaryButton : secondaryButton}
              >
                <Play className="size-4" aria-hidden="true" />
                เริ่มทบทวน
              </Link>
              <Link to={`/app/decks/${deck.id}`} className={secondaryButton}>
                <Plus className="size-4" aria-hidden="true" />
                เพิ่มการ์ด
              </Link>
              <span className="flex-1" />
              <Link
                to={`/app/decks/${deck.id}/options`}
                className={ghostButton}
                aria-label={`ตั้งค่า สำรับ ${label}`}
              >
                <Settings className="size-3.5" aria-hidden="true" />
                ตั้งค่า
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
                aria-label={`เปลี่ยนชื่อ สำรับ ${label}`}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                เปลี่ยนชื่อ
              </button>
              <button
                ref={deleteTriggerRef}
                type="button"
                className={ghostButton}
                onClick={() => {
                  returnFocusTargetRef.current = null
                  setMode('confirm-delete')
                }}
                aria-label={`ลบ สำรับ ${label}`}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                ลบ
              </button>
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
          aria-label={`สำรับย่อยของ ${label}`}
          className="ml-3 flex flex-col gap-3 border-l-2 border-border pl-3 sm:ml-6 sm:pl-5"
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
