import { type RefObject, useContext, useEffect, useId, useRef } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router'
import { dangerButton, secondaryButton } from '@/features/app-shell/styles'
import { useT } from '@/lib/i18n'

type GuardProps = { isDirty: boolean; dirtyRef?: RefObject<boolean> }

/** Guards in-app navigation and browser Back when running inside a data router. */
export function UnsavedNavigationGuard({ isDirty, dirtyRef }: GuardProps) {
  useEffect(() => {
    if (!isDirty) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  const dataRouter = useContext(UNSAFE_DataRouterContext)
  if (!dataRouter) return null
  return <DataRouterUnsavedGuard isDirty={isDirty} dirtyRef={dirtyRef} />
}

function DataRouterUnsavedGuard({ isDirty, dirtyRef }: GuardProps) {
  const { t } = useT()
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirtyRef?.current ?? isDirty) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )

  return (
    <UnsavedChangesDialog
      open={blocker.state === 'blocked'}
      title={t('ยังไม่ได้บันทึกการแก้ไข', 'Unsaved changes')}
      message={t(
        'การแก้ไขที่ยังไม่ได้บันทึกจะหายไปหากออกจากหน้านี้',
        'Your unsaved changes will be lost if you leave this page.',
      )}
      confirmLabel={t('ละทิ้งและออก', 'Discard & leave')}
      cancelLabel={t('อยู่หน้านี้ต่อ', 'Stay on page')}
      onCancel={() => {
        if (blocker.state === 'blocked') blocker.reset()
      }}
      onConfirm={() => {
        if (dirtyRef) dirtyRef.current = false
        if (blocker.state === 'blocked') blocker.proceed()
      }}
    />
  )
}

export function UnsavedChangesDialog({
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
