import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Library, Pencil, Play, Plus, Settings, Trash2 } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { deleteDeck, restoreDeck, updateDeck } from '@/db/repositories'
import { downloadBackup } from '@/lib/backup'
import { toast } from '@/lib/toast'
import { useNow } from '@/lib/use-now'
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

export function DeckListPage() {
  const now = useNow()
  const summaries = useLiveQuery(() => loadDeckSummaries(now), [now])
  const [exporting, setExporting] = useState(false)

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
            <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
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
              {exporting ? 'กำลังสำรอง…' : 'สำรองข้อมูล'}
            </button>
            <Link to="/app/starter-decks" className={secondaryButton}>
              <Library className="size-4" aria-hidden="true" />
              สำรับพร้อมใช้งาน
            </Link>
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
                สร้างสำรับแรกของคุณเอง หรือเลือกจากสำรับพร้อมใช้งานเพื่อเริ่มทบทวนได้ทันที
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link to="/app/decks/new" className={primaryButton}>
                  <Plus className="size-4" aria-hidden="true" />
                  สร้างสำรับแรก
                </Link>
                <Link to="/app/starter-decks" className={secondaryButton}>
                  <Library className="size-4" aria-hidden="true" />
                  เลือกสำรับพร้อมใช้งาน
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
      </section>
    </>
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
            <Link
              to={`/app/decks/${deck.id}/options`}
              className={ghostButton}
              aria-label={`ตั้งค่าสำรับ ${deck.name}`}
            >
              <Settings className="size-3.5" aria-hidden="true" />
              ตั้งค่า
            </Link>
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
