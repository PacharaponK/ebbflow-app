import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { createNote, updateNote } from '@/db/repositories'
import type { ID, Note } from '@/db/types'
import {
  fieldClass,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { modKeyLabel } from '@/lib/platform'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

type EditableType = 'basic' | 'basic-reversed'

const TYPE_OPTIONS: { value: EditableType; label: string }[] = [
  { value: 'basic', label: 'พื้นฐาน (1 การ์ด)' },
  { value: 'basic-reversed', label: 'ไป-กลับ (2 การ์ด)' },
]

/**
 * Plain-text editor for Basic and Basic + Reversed notes. Pass `note` to edit; remount with
 * a new `key` to switch notes.
 */
export function NoteEditor({
  deckId,
  note,
  onDone,
  onDirtyChange,
  autoFocusFront = false,
  formRef,
}: {
  deckId: ID
  note: Note | null
  onDone: () => void
  onDirtyChange?: (dirty: boolean) => void
  autoFocusFront?: boolean
  formRef?: RefObject<HTMLFormElement | null>
}) {
  const frontId = useId()
  const backId = useId()
  const frontRef = useRef<HTMLTextAreaElement>(null)
  const initialType: EditableType =
    note?.type === 'basic-reversed' ? 'basic-reversed' : 'basic'
  const initialFront = note?.fields.Front ?? ''
  const initialBack = note?.fields.Back ?? ''

  const [type, setType] = useState<EditableType>(initialType)
  const [front, setFront] = useState(initialFront)
  const [back, setBack] = useState(initialBack)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const modKey = modKeyLabel()

  const isDirty = type !== initialType || front !== initialFront || back !== initialBack
  const onDirtyChangeRef = useRef(onDirtyChange)

  useEffect(() => {
    onDirtyChangeRef.current = onDirtyChange
  }, [onDirtyChange])

  useEffect(() => {
    onDirtyChangeRef.current?.(isDirty)
  }, [isDirty])

  useEffect(
    () => () => {
      onDirtyChangeRef.current?.(false)
    },
    [],
  )

  useEffect(() => {
    if (autoFocusFront) frontRef.current?.focus()
  }, [autoFocusFront])

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      if (note) {
        await updateNote(note.id, { front, back, type })
        onDirtyChangeRef.current?.(false)
        toast.success('บันทึกการแก้ไขโน้ตแล้ว')
        onDone()
      } else {
        const { cards } = await createNote({ deckId, type, front, back })
        setFront('')
        setBack('')
        onDirtyChangeRef.current?.(false)
        toast.success(`เพิ่มแล้ว ${cards.length} การ์ด`)
        frontRef.current?.focus()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ ลองอีกครั้ง')
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void save()
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-label={note ? 'แก้ไขโน้ต' : 'เพิ่มการ์ดใหม่'}
      className={panelClass}
    >
      <h2 className="font-display text-xl font-bold tracking-tight">
        {note ? 'แก้ไขโน้ต' : 'เพิ่มการ์ดใหม่'}
      </h2>

      <fieldset className="mt-4">
        <legend className={labelClass}>ประเภทโน้ต</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {TYPE_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={cn(
                'cursor-pointer rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                type === option.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-secondary',
              )}
            >
              <input
                type="radio"
                name="note-type"
                value={option.value}
                checked={type === option.value}
                onChange={() => setType(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={frontId} className={labelClass}>
            ด้านหน้า
          </label>
          <textarea
            ref={frontRef}
            id={frontId}
            className={cn(fieldClass, 'min-h-32 resize-y')}
            value={front}
            onChange={(e) => setFront(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="คำถาม หรือคำศัพท์"
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={backId} className={labelClass}>
            ด้านหลัง
          </label>
          <textarea
            id={backId}
            className={cn(fieldClass, 'min-h-32 resize-y')}
            value={back}
            onChange={(e) => setBack(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="คำตอบ หรือความหมาย"
            required
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className={primaryButton} disabled={saving}>
          {note ? 'บันทึกการแก้ไข' : 'เพิ่มการ์ด'}
        </button>
        {note && (
          <button type="button" className={secondaryButton} onClick={onDone}>
            ยกเลิก
          </button>
        )}
        <span className="text-xs text-ink-faint">
          กด <kbd className="font-mono">{modKey}</kbd> +{' '}
          <kbd className="font-mono">Enter</kbd> เพื่อบันทึก
        </span>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
