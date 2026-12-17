import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  FolderPlus,
  Pencil,
  Play,
  Search,
  Settings,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Seo } from '@/components/Seo'
import { deleteNote } from '@/db/repositories'
import type { Note } from '@/db/types'
import {
  dangerButton,
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { DueCounts } from '@/features/decks/DueCounts'
import { revealClozes } from '@/lib/cloze'
import { displayDeckName, leafName } from '@/lib/deck-tree'
import { previewText } from '@/lib/html'
import { toast } from '@/lib/toast'
import { useNow } from '@/lib/use-now'
import { loadDeckDetail } from './deck-detail-data'
import { NoteEditor } from './NoteEditor'

export function DeckDetailPage() {
  const { deckId = '' } = useParams()
  const now = useNow()
  const detail = useLiveQuery(() => loadDeckDetail(deckId, now), [deckId, now])
  // The note being edited lives in the URL (`?edit=<noteId>`), so other pages can link to it.
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit')
  const editing = (editId && detail?.notes.find((note) => note.id === editId)) || null
  const setEditing = useCallback(
    (note: Note | null) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (note) next.set('edit', note.id)
          else next.delete('edit')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  const editorRef = useRef<HTMLFormElement>(null)
  const editorDirtyRef = useRef(false)

  const handleDirtyChange = useCallback((dirty: boolean) => {
    editorDirtyRef.current = dirty
  }, [])

  function handleEditNote(note: Note) {
    if (
      editorDirtyRef.current &&
      editing?.id !== note.id &&
      !window.confirm('คุณมีการแก้ไขที่ยังไม่ได้บันทึก ต้องการละทิ้งและแก้ไขโน้ตอื่นหรือไม่?')
    ) {
      return
    }
    setEditing(note)
    editorRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
  }

  const deck = detail?.summary.deck

  return (
    <>
      <Seo
        title={deck ? `${displayDeckName(deck.name)} · จัดการการ์ด` : 'จัดการการ์ด'}
        description="เพิ่มและแก้ไขการ์ดในสำรับ Ebbflow"
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link to="/app" className={`${ghostButton} -ml-3 self-start`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          สำรับการ์ด
        </Link>

        {detail === undefined ? (
          <div aria-busy="true" className="mt-6 flex flex-col gap-6">
            <span className="sr-only">กำลังโหลด…</span>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="h-4 w-36 animate-pulse rounded-full bg-muted" />
                <div className="h-10 w-64 animate-pulse rounded-2xl bg-muted" />
                <div className="h-7 w-48 animate-pulse rounded-full bg-muted" />
              </div>
              <div className="h-10 w-32 animate-pulse rounded-full bg-muted" />
            </div>
            <div className={`${panelClass} flex flex-col gap-4`}>
              <div className="h-6 w-32 animate-pulse rounded-full bg-muted" />
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="h-32 animate-pulse rounded-2xl bg-muted" />
                <div className="h-32 animate-pulse rounded-2xl bg-muted" />
              </div>
            </div>
          </div>
        ) : detail === null ? (
          <div className={`${panelClass} mt-6`}>
            <h1 className="font-display text-3xl font-bold tracking-tight">ไม่พบสำรับนี้</h1>
            <p className="mt-2 text-muted-foreground">สำรับอาจถูกลบไปแล้ว</p>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              กลับไปที่สำรับการ์ด
            </Link>
          </div>
        ) : (
          <>
            <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                {detail.ancestors.length > 0 && (
                  <nav aria-label="อยู่ในสำรับ" className="mb-1">
                    <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                      {detail.ancestors.map((ancestor, index) => (
                        <li key={ancestor.id} className="flex items-center gap-1">
                          {index > 0 && <span aria-hidden="true">›</span>}
                          <Link
                            to={`/app/decks/${ancestor.id}`}
                            className="rounded-sm font-medium underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            {leafName(ancestor.name)}
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </nav>
                )}
                <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                  จัดการการ์ด · ทั้งหมด {detail.summary.totalCards} การ์ด
                  {detail.children.length > 0 && ' (รวมสำรับย่อย)'}
                </p>
                <h1 className="mt-1 font-display text-4xl leading-[1.16] font-bold tracking-tight break-words">
                  {detail.label}
                </h1>
                <DueCounts counts={detail.summary.counts} className="mt-3" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/app/decks/${detail.summary.deck.id}/options`}
                  className={secondaryButton}
                >
                  <Settings className="size-4" aria-hidden="true" />
                  ตั้งค่า
                </Link>
                <Link
                  to={`/app/decks/${detail.summary.deck.id}/review`}
                  className={primaryButton}
                >
                  <Play className="size-4" aria-hidden="true" />
                  เริ่มทบทวน
                </Link>
              </div>
            </header>

            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              {detail.children.length > 0 && (
                <>
                  <span className="font-semibold text-foreground">สำรับย่อย:</span>
                  <ul aria-label="สำรับย่อย" className="contents">
                    {detail.children.map((child) => (
                      <li key={child.deck.id}>
                        <Link
                          to={`/app/decks/${child.deck.id}`}
                          className="inline-flex rounded-full border border-border bg-card px-3 py-1 font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        >
                          {child.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <Link
                to={`/app/decks/new?parent=${detail.summary.deck.id}`}
                className={`${ghostButton} ${detail.children.length > 0 ? '' : '-ml-3'}`}
              >
                <FolderPlus className="size-3.5" aria-hidden="true" />
                เพิ่มสำรับย่อย
              </Link>
            </div>

            <div className="mt-6">
              <NoteEditor
                key={editing?.id ?? 'new'}
                deckId={detail.summary.deck.id}
                note={editing}
                onDone={() => setEditing(null)}
                onDirtyChange={handleDirtyChange}
                autoFocusFront={editing !== null}
                formRef={editorRef}
              />
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold tracking-tight">
                โน้ตในสำรับ ({detail.notes.length})
              </h2>
              {detail.notes.length > 0 && (
                <Link
                  to={`/app/browse?deck=${detail.summary.deck.id}`}
                  className={`${ghostButton} -mr-3`}
                >
                  <Search className="size-3.5" aria-hidden="true" />
                  ค้นหาและจัดการการ์ด
                </Link>
              )}
            </div>
            {detail.notes.length === 0 ? (
              <p className="mt-3 text-muted-foreground">
                ยังไม่มีการ์ด เพิ่มการ์ดแรกได้จากฟอร์มด้านบน
              </p>
            ) : (
              <ul className="mt-4 flex flex-col gap-3" aria-label="รายการโน้ต">
                {detail.notes.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    isEditing={editing?.id === note.id}
                    onEdit={() => handleEditNote(note)}
                    onDeleted={() => {
                      if (editing?.id === note.id) setEditing(null)
                    }}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </>
  )
}

const NOTE_TYPE_LABELS: Record<Note['type'], string> = {
  basic: 'พื้นฐาน',
  'basic-reversed': 'ไป-กลับ',
  cloze: 'เติมคำ',
}

function NoteRow({
  note,
  isEditing,
  onEdit,
  onDeleted,
}: {
  note: Note
  isEditing: boolean
  onEdit: () => void
  onDeleted: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const rowRef = useRef<HTMLLIElement>(null)
  const cancelBtnRef = useRef<HTMLButtonElement>(null)
  const deleteBtnRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef(false)
  const isCloze = note.type === 'cloze'
  const front = previewText(
    isCloze ? revealClozes(note.fields.Text ?? '') : (note.fields.Front ?? ''),
  )
  const back = previewText((isCloze ? note.fields.Extra : note.fields.Back) ?? '')

  useEffect(() => {
    if (confirming) {
      cancelBtnRef.current?.focus()
    } else if (returnFocusRef.current) {
      returnFocusRef.current = false
      deleteBtnRef.current?.focus()
    }
  }, [confirming])

  useEffect(() => {
    if (!confirming) return
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (!rowRef.current?.contains(document.activeElement)) return
      event.preventDefault()
      returnFocusRef.current = true
      setConfirming(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [confirming])

  function cancelDelete() {
    returnFocusRef.current = true
    setConfirming(false)
  }

  async function handleDelete() {
    try {
      await deleteNote(note.id)
      toast.info('ลบโน้ตออกจากสำรับแล้ว')
      onDeleted()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ลบโน้ตไม่สำเร็จ ลองอีกครั้ง')
    }
  }

  return (
    <li
      ref={rowRef}
      className={`rounded-2xl border bg-card px-5 py-4 ${isEditing ? 'border-ring' : 'border-border'}`}
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-4">
          <p className="line-clamp-3 font-medium break-words whitespace-pre-wrap text-foreground">
            {front}
          </p>
          <p className="line-clamp-3 break-words whitespace-pre-wrap text-muted-foreground">
            {back}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          {NOTE_TYPE_LABELS[note.type]}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
        {confirming ? (
          <>
            <span className="mr-2 text-sm text-foreground">ลบโน้ตนี้?</span>
            <button type="button" className={dangerButton} onClick={handleDelete}>
              ยืนยันลบ
            </button>
            <button
              ref={cancelBtnRef}
              type="button"
              className={secondaryButton}
              onClick={cancelDelete}
            >
              ยกเลิก
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={ghostButton}
              onClick={onEdit}
              aria-label={`แก้ไข โน้ต ${front}`}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              แก้ไข
            </button>
            <button
              ref={deleteBtnRef}
              type="button"
              className={ghostButton}
              onClick={() => setConfirming(true)}
              aria-label={`ลบ โน้ต ${front}`}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              ลบ
            </button>
          </>
        )}
      </div>
    </li>
  )
}
