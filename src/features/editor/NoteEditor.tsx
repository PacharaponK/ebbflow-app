import { type FormEvent, type RefObject, useEffect, useId, useRef, useState } from 'react'
import { createNote, updateNote } from '@/db/repositories'
import type { ID, Note } from '@/db/types'
import {
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { modKeyLabel } from '@/lib/platform'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { isBlankHtml } from '@/lib/html'
import { hasMath } from '@/lib/math'
import { ClozePreview } from './ClozePreview'
import { MathPreview } from './MathPreview'
import { NoteExamples } from './NoteExamples'
import { RichTextEditor, type RichTextEditorHandle } from './RichTextEditor'

type EditableType = Note['type']

const TYPE_OPTIONS: { value: EditableType; label: string }[] = [
  { value: 'basic', label: 'พื้นฐาน (1 การ์ด)' },
  { value: 'basic-reversed', label: 'ไป-กลับ (2 การ์ด)' },
  { value: 'cloze', label: 'เติมคำ (1 การ์ดต่อช่อง)' },
]

/** Labels and hints for the two fields: Front/Back, or a cloze's Text/Extra. */
const FIELD_COPY = {
  basic: {
    first: { label: 'ด้านหน้า', placeholder: 'คำถาม หรือคำศัพท์' },
    second: { label: 'ด้านหลัง', placeholder: 'คำตอบ หรือความหมาย' },
  },
  cloze: {
    first: { label: 'ข้อความ', placeholder: 'เช่น เมืองหลวงของญี่ปุ่นคือโตเกียว' },
    second: {
      label: 'ข้อมูลเพิ่มเติม (ไม่บังคับ)',
      placeholder: 'แสดงหลังเปิดดูคำตอบ',
    },
  },
}

/**
 * Rich-text editor for Basic, Basic + Reversed and cloze notes; fields are saved as HTML.
 * The two editors hold Front/Back, or a cloze note's Text/Extra; switching type keeps what
 * was typed. Pass `note` to edit (cloze and basic notes cannot be converted into each
 * other); remount with a new `key` to switch notes.
 */
export interface NoteEditorHandle {
  focusFront: () => void
}

export function NoteEditor({
  deckId,
  note,
  onDone,
  onDirtyChange,
  autoFocusFront = false,
  formRef,
  editorHandleRef,
}: {
  deckId: ID
  note: Note | null
  onDone: () => void
  onDirtyChange?: (dirty: boolean) => void
  autoFocusFront?: boolean
  formRef?: RefObject<HTMLFormElement | null>
  editorHandleRef?: RefObject<NoteEditorHandle | null>
}) {
  const frontId = useId()
  const backId = useId()
  const frontRef = useRef<RichTextEditorHandle>(null)
  const initialType: EditableType = note?.type ?? 'basic'
  const initialFront =
    (note?.type === 'cloze' ? note.fields.Text : note?.fields.Front) ?? ''
  const initialBack =
    (note?.type === 'cloze' ? note.fields.Extra : note?.fields.Back) ?? ''
  const typeOptions = note
    ? TYPE_OPTIONS.filter(
        (option) => (option.value === 'cloze') === (note.type === 'cloze'),
      )
    : TYPE_OPTIONS

  const [type, setType] = useState<EditableType>(initialType)
  const [front, setFront] = useState(initialFront)
  const [back, setBack] = useState(initialBack)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const modKey = modKeyLabel()
  const isCloze = type === 'cloze'
  const copy = isCloze ? FIELD_COPY.cloze : FIELD_COPY.basic

  const isDirty = note
    ? type !== initialType || front !== initialFront || back !== initialBack
    : !isBlankHtml(front) || !isBlankHtml(back)
  const onDirtyChangeRef = useRef(onDirtyChange)

  useEffect(() => {
    if (!editorHandleRef) return
    editorHandleRef.current = {
      focusFront: () => frontRef.current?.focus(),
    }
    return () => {
      editorHandleRef.current = null
    }
  }, [editorHandleRef])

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
        await updateNote(
          note.id,
          type === 'cloze' ? { text: front, extra: back } : { front, back, type },
        )
        onDirtyChangeRef.current?.(false)
        toast.success('บันทึกการแก้ไขโน้ตแล้ว')
        onDone()
      } else {
        const { cards } = await createNote(
          type === 'cloze'
            ? { deckId, type, text: front, extra: back }
            : { deckId, type, front, back },
        )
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

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-label={note ? 'แก้ไขโน้ต' : 'เพิ่มการ์ดใหม่'}
      className={cn(panelClass, 'scroll-mt-4 p-4 sm:p-8')}
    >
      <h2 className="font-display text-xl font-bold tracking-tight">
        {note ? 'แก้ไขโน้ต' : 'เพิ่มการ์ดใหม่'}
      </h2>

      {typeOptions.length > 1 && (
        <fieldset className="mt-4">
          <legend className={labelClass}>ประเภทโน้ต</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {typeOptions.map((option) => (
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
      )}

      <NoteExamples
        type={type}
        labels={{ first: copy.first.label, second: copy.second.label }}
        canUse={isBlankHtml(front) && isBlankHtml(back)}
        onUse={(first, second) => {
          setFront(first)
          setBack(second)
          frontRef.current?.focus()
        }}
      />

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span id={frontId} className={labelClass}>
            {copy.first.label}
          </span>
          <RichTextEditor
            ref={frontRef}
            labelId={frontId}
            value={front}
            onChange={setFront}
            onSubmit={() => void save()}
            placeholder={copy.first.placeholder}
            cloze={isCloze}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span id={backId} className={labelClass}>
            {copy.second.label}
          </span>
          <RichTextEditor
            labelId={backId}
            value={back}
            onChange={setBack}
            onSubmit={() => void save()}
            placeholder={copy.second.placeholder}
          />
        </div>
      </div>

      {isCloze ? (
        <ClozePreview text={front} />
      ) : (
        (hasMath(front) || hasMath(back)) && (
          <MathPreview
            sides={[
              { label: copy.first.label, html: front },
              { label: copy.second.label, html: back },
            ]}
          />
        )
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className={primaryButton} disabled={saving}>
          {note ? 'บันทึกการแก้ไข' : 'เพิ่มการ์ด'}
        </button>
        {note && (
          <button
            type="button"
            className={secondaryButton}
            onClick={() => {
              onDirtyChangeRef.current?.(false)
              onDone()
            }}
          >
            ยกเลิก
          </button>
        )}
        <span className="text-xs text-ink-faint pointer-coarse:hidden">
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
