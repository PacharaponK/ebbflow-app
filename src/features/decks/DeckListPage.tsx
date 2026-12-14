import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Seo } from '@/components/Seo'
import { deleteDeck, restoreDeck, updateDeck } from '@/db/repositories'
import { downloadBackup, requestPersistentStorage } from '@/lib/backup'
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
import { type DeckSummary, loadDeckSummaries } from './deck-data'
import { DueCounts } from './DueCounts'
import {
  countStarterCards,
  installStarterDeck,
  STARTER_DECK_CATEGORIES,
  STARTER_DECKS,
  type StarterDeckCategory,
  type StarterDeckTemplate,
} from './starter-decks'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

export function DeckListPage() {
  const now = useNow()
  const summaries = useLiveQuery(() => loadDeckSummaries(now), [now])
  const [exporting, setExporting] = useState(false)

  const existingDeckNames = new Set(
    (summaries ?? []).map((summary) => summary.deck.name.trim()),
  )

  async function handleExportBackup() {
    if (exporting || !summaries || summaries.length === 0) return
    setExporting(true)
    try {
      const { deckCount, cardCount } = await downloadBackup()
      toast.success('ดาวน์โหลดไฟล์สำรองข้อมูลแล้ว', `${deckCount} สำรับ · ${cardCount} การ์ด`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <Seo title="สำรับการ์ด" description="สำรับแฟลชการ์ด Ebbflow ของคุณ" noindex />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground">
              พื้นที่ทำงานแบบ Local-first · เก็บในเบราว์เซอร์นี้
            </p>
            <h1 className="mt-2 font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
              สำรับการ์ด
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              disabled={!summaries || summaries.length === 0 || exporting}
              className={secondaryButton}
            >
              <Download className="size-4" aria-hidden="true" />
              {exporting ? 'กำลังสำรอง…' : 'สำรองข้อมูล JSON'}
            </button>
            <Link to="/app/decks/new" className={primaryButton}>
              <Plus className="size-4" aria-hidden="true" />
              สร้างสำรับใหม่
            </Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4">
          {summaries === undefined ? (
            <div aria-busy="true" className="flex flex-col gap-4">
              <span className="sr-only">กำลังโหลดสำรับ…</span>
              {[0, 1].map((item) => (
                <div key={item} className={`${panelClass} flex flex-col gap-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-2">
                      <div className="h-7 w-48 animate-pulse rounded-full bg-muted" />
                      <div className="h-4 w-24 animate-pulse rounded-full bg-muted" />
                    </div>
                    <div className="h-7 w-44 animate-pulse rounded-full bg-muted" />
                  </div>
                  <div className="flex gap-2">
                    <div className="h-10 w-32 animate-pulse rounded-full bg-muted" />
                    <div className="h-10 w-28 animate-pulse rounded-full bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : summaries.length === 0 ? (
            <div className={`${panelClass} text-center`}>
              <h2 className="font-display text-2xl font-bold tracking-tight">
                ยังไม่มีสำรับ
              </h2>
              <p className="mt-2 text-muted-foreground">
                สร้างสำรับแรกของคุณเอง หรือเลือกเพิ่มสำรับพร้อมใช้งานด้านล่างได้ทันที
              </p>
              <div className="mt-6 flex justify-center">
                <Link to="/app/decks/new" className={primaryButton}>
                  <Plus className="size-4" aria-hidden="true" />
                  สร้างสำรับแรก
                </Link>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-4" aria-label="รายการสำรับ">
              {summaries.map((summary) => (
                <DeckRow key={summary.deck.id} summary={summary} />
              ))}
            </ul>
          )}
        </div>

        {summaries !== undefined && (
          <StarterDecksSection
            existingDeckNames={existingDeckNames}
            hasUserDecks={summaries.length > 0}
          />
        )}
      </section>
    </>
  )
}

function StarterDecksSection({
  existingDeckNames,
  hasUserDecks,
  defaultOpen,
}: {
  existingDeckNames: ReadonlySet<string>
  hasUserDecks: boolean
  defaultOpen?: boolean
}) {
  const { hash } = useLocation()
  const [category, setCategory] = useState<'ทั้งหมด' | StarterDeckCategory>('ทั้งหมด')
  const [installingId, setInstallingId] = useState<string | null>(null)
  const [userOpen, setUserOpen] = useState<boolean | null>(null)

  const isOpen = defaultOpen ?? userOpen ?? (!hasUserDecks || hash === '#starter-decks')

  const visibleTemplates =
    category === 'ทั้งหมด'
      ? STARTER_DECKS
      : STARTER_DECKS.filter((template) => template.category === category)

  async function handleInstall(template: StarterDeckTemplate) {
    if (installingId) return
    setInstallingId(template.id)
    try {
      const { deck, cardCount } = await installStarterDeck(template)
      void requestPersistentStorage()
      toast.success(`เพิ่มสำรับ "${deck.name}" แล้ว`, `พร้อมใช้งาน ${cardCount} การ์ด`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setInstallingId(null)
    }
  }

  return (
    <section
      id="starter-decks"
      aria-labelledby="starter-decks-heading"
      className="mt-12 border-t border-border pt-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="starter-decks-heading"
            className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            สำรับพร้อมใช้งาน
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            เพิ่มสำรับตัวอย่างลงในเครื่องเพื่อเริ่มทบทวนได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOpen && (
            <fieldset
              aria-label="กรองหมวดหมู่สำรับพร้อมใช้งาน"
              className="flex min-w-0 flex-wrap gap-2"
            >
              {STARTER_DECK_CATEGORIES.map((item) => {
                const active = category === item
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(item)}
                    className={cn(
                      'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                    )}
                  >
                    {item}
                  </button>
                )
              })}
            </fieldset>
          )}

          {hasUserDecks && (
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setUserOpen(!isOpen)}
              className={secondaryButton}
            >
              {isOpen ? (
                <>
                  <ChevronUp className="size-4" aria-hidden="true" />
                  ซ่อนสำรับพร้อมใช้งาน
                </>
              ) : (
                <>
                  <ChevronDown className="size-4" aria-hidden="true" />
                  เรียกดูสำรับพร้อมใช้งาน
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <ul aria-label="รายการสำรับพร้อมใช้งาน" className="mt-6 grid gap-4 sm:grid-cols-2">
          {visibleTemplates.map((template) => {
            const cardCount = countStarterCards(template)
            const alreadyAdded = existingDeckNames.has(template.name)
            const isInstalling = installingId === template.id

            return (
              <li
                key={template.id}
                aria-label={template.name}
                className="flex flex-col justify-between gap-4 rounded-[24px] border border-border bg-card p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        template.badgeClass,
                      )}
                    >
                      {template.category}
                    </span>
                    {alreadyAdded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#35C98E]/18 px-2.5 py-0.5 text-xs font-semibold text-state-review-ink">
                        <Check className="size-3" aria-hidden="true" />
                        มีในสำรับแล้ว
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3 font-display text-xl font-bold tracking-tight text-foreground">
                    {template.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {template.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="font-mono text-xs text-muted-foreground">
                    {template.notes.length} โน้ต · {cardCount} การ์ด
                  </span>
                  <button
                    type="button"
                    disabled={isInstalling || installingId !== null}
                    onClick={() => void handleInstall(template)}
                    className={alreadyAdded ? secondaryButton : primaryButton}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    {isInstalling ? 'กำลังเพิ่ม…' : alreadyAdded ? 'เพิ่มซ้ำอีกชุด' : 'เพิ่มสำรับนี้'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function DeckRow({ summary }: { summary: DeckSummary }) {
  const { deck, counts, totalCards } = summary
  const renameId = useId()
  const [mode, setMode] = useState<'view' | 'rename' | 'confirm-delete'>('view')
  const [draftName, setDraftName] = useState(deck.name)
  const [error, setError] = useState<string | null>(null)
  const rowRef = useRef<HTMLLIElement>(null)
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
        setDraftName(deck.name)
        setError(null)
        returnFocusTargetRef.current = 'rename'
      } else {
        returnFocusTargetRef.current = 'delete'
      }
      setMode('view')
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mode, deck.name])

  function cancelRename() {
    setDraftName(deck.name)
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
      const updated = await updateDeck(deck.id, { name: draftName })
      setError(null)
      returnFocusTargetRef.current = 'rename'
      setMode('view')
      toast.success(`เปลี่ยนชื่อสำรับเป็น "${updated.name}" แล้ว`)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function handleDelete() {
    const deletedAt = Date.now()
    try {
      await deleteDeck(deck.id, deletedAt)
      toast.info(`ลบสำรับ "${deck.name}" แล้ว`, undefined, {
        durationMs: 6000,
        action: {
          label: 'เลิกทำ',
          onClick: async () => {
            const ok = await restoreDeck(deck.id, deletedAt)
            if (ok) toast.success(`กู้คืนสำรับ "${deck.name}" แล้ว`)
          },
        },
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <li
      ref={rowRef}
      className={`${panelClass} flex flex-col gap-4`}
      aria-label={deck.name}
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
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-tight break-words">
              {deck.name}
            </h2>
            {deck.description && (
              <p className="mt-1 text-sm text-muted-foreground">{deck.description}</p>
            )}
            <p className="mt-1 text-xs text-ink-faint">ทั้งหมด {totalCards} การ์ด</p>
          </div>
          <DueCounts counts={counts} />
        </div>
      )}

      {mode === 'confirm-delete' ? (
        <div
          role="alertdialog"
          aria-label={`ยืนยันการลบสำรับ ${deck.name}`}
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-destructive/8 px-4 py-3"
        >
          <p className="text-sm font-medium text-foreground">
            ลบสำรับนี้และการ์ดทั้งหมด {totalCards} ใบ? ประวัติการทบทวนจะถูกลบด้วย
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
            <button
              ref={renameTriggerRef}
              type="button"
              className={ghostButton}
              onClick={() => {
                setDraftName(deck.name)
                returnFocusTargetRef.current = null
                setMode('rename')
              }}
              aria-label={`เปลี่ยนชื่อสำรับ ${deck.name}`}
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
              aria-label={`ลบสำรับ ${deck.name}`}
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
    </li>
  )
}
