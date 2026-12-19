import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  FolderPlus,
  List,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react'
import {
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import {
  Link,
  UNSAFE_DataRouterContext,
  useBlocker,
  useParams,
  useSearchParams,
} from 'react-router'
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
import { type Locale, useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { useNow } from '@/lib/use-now'
import { loadDeckDetail } from './deck-detail-data'
import { NoteEditor, type NoteEditorHandle } from './NoteEditor'

export function DeckDetailPage() {
  const { locale, t } = useT()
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
  const editorHandleRef = useRef<NoteEditorHandle | null>(null)
  const notesHeadingRef = useRef<HTMLHeadingElement>(null)
  const editorDirtyRef = useRef(false)
  const [isDirty, setIsDirty] = useState(false)
  const [pendingNote, setPendingNote] = useState<Note | null>(null)

  const handleDirtyChange = useCallback((dirty: boolean) => {
    editorDirtyRef.current = dirty
    setIsDirty(dirty)
  }, [])

  useEffect(() => {
    if (!isDirty) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  function handleEditNote(note: Note) {
    if (editorDirtyRef.current && editing?.id !== note.id) {
      setPendingNote(note)
      return
    }
    setEditing(note)
    editorRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
  }

  function jumpToEditor() {
    editorRef.current?.scrollIntoView?.({ behavior: 'auto', block: 'start' })
    editorHandleRef.current?.focusFront()
  }

  function jumpToNotes() {
    notesHeadingRef.current?.scrollIntoView?.({ behavior: 'auto', block: 'start' })
    notesHeadingRef.current?.focus({ preventScroll: true })
  }

  const deck = detail?.summary.deck

  return (
    <>
      <Seo
        title={
          deck
            ? `${displayDeckName(deck.name)} · ${t('จัดการการ์ด', 'Manage cards')}`
            : t('จัดการการ์ด', 'Manage cards')
        }
        description={t(
          'เพิ่มและแก้ไขการ์ดในสำรับ Ebbflow',
          'Add and edit cards in your Ebbflow deck',
        )}
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-10 sm:py-14">
        <Link to="/app" className={`${ghostButton} -ml-3 self-start`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('สำรับการ์ด', 'Decks')}
        </Link>

        {detail === undefined ? (
          <div aria-busy="true" className="mt-6 flex flex-col gap-6">
            <span className="sr-only">{t('กำลังโหลด…', 'Loading…')}</span>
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
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {t('ไม่พบสำรับนี้', 'Deck not found')}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {t('สำรับอาจถูกลบไปแล้ว', 'This deck may have been deleted.')}
            </p>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              {t('กลับไปที่สำรับการ์ด', 'Back to decks')}
            </Link>
          </div>
        ) : (
          <>
            <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                {detail.ancestors.length > 0 && (
                  <nav aria-label={t('อยู่ในสำรับ', 'Parent decks')} className="mb-1">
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
                  {t(
                    `จัดการการ์ด · ทั้งหมด ${detail.summary.totalCards} การ์ด`,
                    `Manage cards · ${detail.summary.totalCards} ${detail.summary.totalCards === 1 ? 'card' : 'cards'} total`,
                  )}
                  {detail.children.length > 0 &&
                    t(' (รวมสำรับย่อย)', ' (including subdecks)')}
                </p>
                <h1 className="mt-1 font-display text-3xl leading-[1.16] font-bold tracking-tight break-words sm:text-4xl">
                  {detail.label}
                </h1>
                <DueCounts counts={detail.summary.counts} className="mt-2.5 sm:mt-3" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/app/decks/${detail.summary.deck.id}/options`}
                  className={secondaryButton}
                >
                  <Settings className="size-4" aria-hidden="true" />
                  {t('ตั้งค่า', 'Options')}
                </Link>
                <Link
                  to={`/app/decks/${detail.summary.deck.id}/review`}
                  className={primaryButton}
                >
                  <Play className="size-4" aria-hidden="true" />
                  {t('เริ่มทบทวน', 'Study now')}
                </Link>
              </div>
            </header>

            <nav
              aria-label={t('ทางลัดในสำรับ', 'Deck shortcuts')}
              className="mt-4 flex flex-wrap items-center gap-2"
            >
              <button type="button" onClick={jumpToEditor} className={secondaryButton}>
                <Plus className="size-4" aria-hidden="true" />
                {editing
                  ? t('ไปที่ฟอร์มแก้ไขโน้ต', 'Jump to edit form')
                  : t('เขียนการ์ดใหม่', 'Write new card')}
              </button>
              <button type="button" onClick={jumpToNotes} className={secondaryButton}>
                <List className="size-4" aria-hidden="true" />
                {t(
                  `โน้ตในสำรับ (${detail.notes.length})`,
                  `Notes in deck (${detail.notes.length})`,
                )}
              </button>
              {detail.notes.length > 0 && (
                <Link
                  to={`/app/browse?deck=${detail.summary.deck.id}`}
                  className={ghostButton}
                >
                  <Search className="size-3.5" aria-hidden="true" />
                  {t('ค้นหาโน้ต', 'Search notes')}
                </Link>
              )}
            </nav>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {detail.children.length > 0 && (
                <>
                  <span className="font-semibold text-foreground">
                    {t('สำรับย่อย:', 'Subdecks:')}
                  </span>
                  <ul aria-label={t('สำรับย่อย', 'Subdecks')} className="contents">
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
                {t('เพิ่มสำรับย่อย', 'Add subdeck')}
              </Link>
            </div>

            <div className="mt-5 sm:mt-6">
              <NoteEditor
                key={editing?.id ?? 'new'}
                deckId={detail.summary.deck.id}
                note={editing}
                onDone={() => setEditing(null)}
                onDirtyChange={handleDirtyChange}
                autoFocusFront={editing !== null}
                formRef={editorRef}
                editorHandleRef={editorHandleRef}
              />
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-2 sm:mt-10">
              <h2
                id="deck-notes"
                ref={notesHeadingRef}
                tabIndex={-1}
                className="scroll-mt-4 rounded-sm font-display text-2xl font-bold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {t(
                  `โน้ตในสำรับ (${detail.notes.length})`,
                  `Notes in deck (${detail.notes.length})`,
                )}
              </h2>
              {detail.notes.length > 0 && (
                <Link
                  to={`/app/browse?deck=${detail.summary.deck.id}`}
                  className={`${ghostButton} -mr-3`}
                >
                  <Search className="size-3.5" aria-hidden="true" />
                  {t('ค้นหาและจัดการการ์ด', 'Search & manage cards')}
                </Link>
              )}
            </div>
            {detail.notes.length === 0 ? (
              <p className="mt-3 text-muted-foreground">
                {t(
                  'ยังไม่มีการ์ด เพิ่มการ์ดแรกได้จากฟอร์มด้านบน',
                  'No cards yet. Add your first card using the form above.',
                )}
              </p>
            ) : (
              <ul
                className="mt-4 flex flex-col gap-3"
                aria-label={t('รายการโน้ต', 'Notes list')}
              >
                {detail.notes.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    locale={locale}
                    isEditing={editing?.id === note.id}
                    onEdit={() => handleEditNote(note)}
                    onDeleted={() => {
                      if (editing?.id === note.id) {
                        handleDirtyChange(false)
                        setEditing(null)
                      }
                    }}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <UnsavedNavigationGuard dirtyRef={editorDirtyRef} />
      <UnsavedChangesDialog
        open={pendingNote !== null}
        title={t('ยังไม่ได้บันทึกการแก้ไข', 'Unsaved changes')}
        message={t(
          'คุณมีการแก้ไขที่ยังไม่ได้บันทึก ต้องการละทิ้งและแก้ไขโน้ตอื่นหรือไม่?',
          'You have unsaved changes. Discard them and switch to another note?',
        )}
        confirmLabel={t('ละทิ้งและเปลี่ยนโน้ต', 'Discard & switch')}
        cancelLabel={t('อยู่โน้ตเดิมต่อ', 'Keep editing')}
        onCancel={() => setPendingNote(null)}
        onConfirm={() => {
          const next = pendingNote
          handleDirtyChange(false)
          setPendingNote(null)
          if (next) {
            setEditing(next)
            editorRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
          }
        }}
      />
    </>
  )
}

/** Guards in-app navigation and browser Back when running inside a data router. */
function UnsavedNavigationGuard({ dirtyRef }: { dirtyRef: RefObject<boolean> }) {
  const dataRouter = useContext(UNSAFE_DataRouterContext)
  if (!dataRouter) return null
  return <DataRouterUnsavedGuard dirtyRef={dirtyRef} />
}

function DataRouterUnsavedGuard({ dirtyRef }: { dirtyRef: RefObject<boolean> }) {
  const { t } = useT()
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Boolean(dirtyRef.current) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )

  return (
    <UnsavedChangesDialog
      open={blocker.state === 'blocked'}
      title={t('ยังไม่ได้บันทึกการแก้ไข', 'Unsaved changes')}
      message={t(
        'ข้อมูลที่คุณพิมพ์ไว้ในฟอร์มการ์ดจะหายไปหากออกจากหน้านี้',
        'What you typed in the card form will be lost if you leave this page.',
      )}
      confirmLabel={t('ละทิ้งและออก', 'Discard & leave')}
      cancelLabel={t('อยู่หน้านี้ต่อ', 'Stay on page')}
      onCancel={() => {
        if (blocker.state === 'blocked') blocker.reset()
      }}
      onConfirm={() => {
        dirtyRef.current = false
        if (blocker.state === 'blocked') blocker.proceed()
      }}
    />
  )
}

function UnsavedChangesDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const stayBtnRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      stayBtnRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-[24px] border border-border bg-card p-6 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      <h2 id={titleId} className="font-display text-xl font-bold tracking-tight">
        {title}
      </h2>
      <p id={descId} className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button
          ref={stayBtnRef}
          type="button"
          className={secondaryButton}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button type="button" className={dangerButton} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

const NOTE_TYPE_LABELS_BY_LOCALE: Record<Locale, Record<Note['type'], string>> = {
  th: {
    basic: 'พื้นฐาน',
    'basic-reversed': 'ไป-กลับ',
    cloze: 'เติมคำ',
  },
  en: {
    basic: 'Basic',
    'basic-reversed': 'Reversed',
    cloze: 'Cloze',
  },
}

function NoteRow({
  note,
  locale,
  isEditing,
  onEdit,
  onDeleted,
}: {
  note: Note
  locale: Locale
  isEditing: boolean
  onEdit: () => void
  onDeleted: () => void
}) {
  const { t } = useT()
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
      toast.info(t('ลบโน้ตออกจากสำรับแล้ว', 'Deleted note from deck'))
      onDeleted()
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t('ลบโน้ตไม่สำเร็จ ลองอีกครั้ง', 'Could not delete note. Please try again.'),
      )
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
          {NOTE_TYPE_LABELS_BY_LOCALE[locale][note.type]}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
        {confirming ? (
          <>
            <span className="mr-2 text-sm text-foreground">
              {t('ลบโน้ตนี้?', 'Delete this note?')}
            </span>
            <button type="button" className={dangerButton} onClick={handleDelete}>
              {t('ยืนยันลบ', 'Confirm delete')}
            </button>
            <button
              ref={cancelBtnRef}
              type="button"
              className={secondaryButton}
              onClick={cancelDelete}
            >
              {t('ยกเลิก', 'Cancel')}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={ghostButton}
              onClick={onEdit}
              aria-label={t(`แก้ไข โน้ต ${front}`, `Edit note ${front}`)}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              {t('แก้ไข', 'Edit')}
            </button>
            <button
              ref={deleteBtnRef}
              type="button"
              className={ghostButton}
              onClick={() => setConfirming(true)}
              aria-label={t(`ลบ โน้ต ${front}`, `Delete note ${front}`)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {t('ลบ', 'Delete')}
            </button>
          </>
        )}
      </div>
    </li>
  )
}
