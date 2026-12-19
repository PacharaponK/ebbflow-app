import { Placeholder } from '@tiptap/extensions'
import {
  EditorContent,
  Extension,
  useEditor,
  useEditorState,
  type Editor,
} from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'
import { StarterKit } from '@tiptap/starter-kit'
import {
  Bold,
  ChevronDown,
  Code,
  ImagePlus,
  Volume2,
  Italic,
  List,
  ListOrdered,
  Quote,
  SquareCode,
  Sigma,
  SquareDashedText,
  Strikethrough,
  Underline,
  type LucideIcon,
} from 'lucide-react'
import {
  type KeyboardEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { nextClozeNumber } from '@/lib/cloze'
import { type Locale, useT } from '@/lib/i18n'
import { Tooltip, TooltipProvider } from '@/components/ui/tooltip'
import { modKeyLabel } from '@/lib/platform'
import { StoredSound, pickSound, soundMarkup } from './editor-sounds'
import { ImagePasteDrop, pickImages, StoredImage } from './editor-images'
import { cn } from '@/lib/utils'

export interface RichTextEditorHandle {
  focus: () => void
}

interface ToolbarAction {
  id: string
  label: Record<Locale, string>
  shortcut?: string
  /** A short how-to for the tooltip; gets the platform's modifier key name. */
  hint?: (mod: string, locale: Locale) => string
  icon: LucideIcon
  /** Tucked behind the "more formatting" toggle on narrow phones so insert tools stay visible. */
  secondary?: boolean
  /** For toggles (bold, lists…): whether the format is on at the cursor. */
  isActive?: (editor: Editor) => boolean
  run: (editor: Editor) => void
}

const ACTIONS: ToolbarAction[] = [
  {
    id: 'bold',
    label: { th: 'ตัวหนา', en: 'Bold' },
    shortcut: 'B',
    hint: (_mod, locale) => (locale === 'en' ? 'Or type **text**' : 'หรือพิมพ์ **ข้อความ**'),
    icon: Bold,
    isActive: (e) => e.isActive('bold'),
    run: (e) => e.chain().focus().toggleBold().run(),
  },
  {
    id: 'italic',
    label: { th: 'ตัวเอียง', en: 'Italic' },
    shortcut: 'I',
    hint: (_mod, locale) => (locale === 'en' ? 'Or type *text*' : 'หรือพิมพ์ *ข้อความ*'),
    icon: Italic,
    isActive: (e) => e.isActive('italic'),
    run: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    id: 'underline',
    label: { th: 'ขีดเส้นใต้', en: 'Underline' },
    shortcut: 'U',
    icon: Underline,
    secondary: true,
    isActive: (e) => e.isActive('underline'),
    run: (e) => e.chain().focus().toggleUnderline().run(),
  },
  {
    id: 'strike',
    label: { th: 'ขีดฆ่า', en: 'Strikethrough' },
    shortcut: 'Shift+S',
    icon: Strikethrough,
    secondary: true,
    isActive: (e) => e.isActive('strike'),
    run: (e) => e.chain().focus().toggleStrike().run(),
  },
  {
    id: 'code',
    label: { th: 'โค้ด', en: 'Inline code' },
    shortcut: 'E',
    hint: (_mod, locale) =>
      locale === 'en'
        ? 'For commands or short snippets, or type `text`'
        : 'สำหรับคำสั่งหรือโค้ดสั้น ๆ หรือพิมพ์ `ข้อความ`',
    icon: Code,
    secondary: true,
    isActive: (e) => e.isActive('code'),
    run: (e) => e.chain().focus().toggleCode().run(),
  },
  {
    id: 'bulletList',
    label: { th: 'รายการแบบจุด', en: 'Bullet list' },
    hint: (_mod, locale) =>
      locale === 'en'
        ? 'Or type - followed by Space at line start'
        : 'หรือพิมพ์ - แล้วเว้นวรรคที่ต้นบรรทัด',
    shortcut: 'Shift+8',
    icon: List,
    secondary: true,
    isActive: (e) => e.isActive('bulletList'),
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'orderedList',
    label: { th: 'รายการแบบตัวเลข', en: 'Numbered list' },
    hint: (_mod, locale) =>
      locale === 'en'
        ? 'Or type 1. followed by Space at line start'
        : 'หรือพิมพ์ 1. แล้วเว้นวรรคที่ต้นบรรทัด',
    shortcut: 'Shift+7',
    icon: ListOrdered,
    secondary: true,
    isActive: (e) => e.isActive('orderedList'),
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'blockquote',
    label: { th: 'ข้อความอ้างอิง', en: 'Blockquote' },
    hint: (_mod, locale) =>
      locale === 'en'
        ? 'Or type > followed by Space at line start'
        : 'หรือพิมพ์ > แล้วเว้นวรรคที่ต้นบรรทัด',
    shortcut: 'Shift+B',
    icon: Quote,
    secondary: true,
    isActive: (e) => e.isActive('blockquote'),
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'codeBlock',
    label: { th: 'บล็อกโค้ด', en: 'Code block' },
    hint: (_mod, locale) =>
      locale === 'en'
        ? 'For multi-line code, or type ``` at line start'
        : 'สำหรับโค้ดหลายบรรทัด หรือพิมพ์ ``` ที่ต้นบรรทัด',
    shortcut: 'Alt+C',
    icon: SquareCode,
    secondary: true,
    isActive: (e) => e.isActive('codeBlock'),
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'math',
    label: { th: 'แทรกสมการ', en: 'Insert math' },
    shortcut: 'Shift+M',
    hint: (_mod, locale) =>
      locale === 'en'
        ? 'Wraps selection in \\( \\) e.g. \\(x^2\\) renders as x². Use \\[ … \\] for display equations'
        : 'ครอบคำที่เลือกด้วย \\( \\) เช่น \\(x^2\\) จะแสดงเป็น x². สมการบรรทัดเดี่ยวใช้ \\[ … \\]',
    icon: Sigma,
    run: (e) => wrapInMath(e),
  },
  {
    id: 'sound',
    label: { th: 'แทรกเสียง', en: 'Insert audio' },
    icon: Volume2,
    run: pickSound,
  },
  {
    id: 'image',
    label: { th: 'แทรกรูปภาพ', en: 'Insert image' },
    hint: (mod, locale) =>
      locale === 'en'
        ? `Or paste with ${mod}+V or drag an image into the field`
        : `หรือวางรูปด้วย ${mod}+V หรือลากไฟล์รูปมาวางในช่อง`,
    icon: ImagePlus,
    run: (e) => pickImages(e),
  },
]

/**
 * Puts `open` before the selection and `close` after it, keeping the selection on the
 * wrapped text; with nothing selected, inserts both and puts the cursor between them.
 */
function wrapSelection(editor: Editor, open: string, close: string): boolean {
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      // Move the ends into text: a select-all starts and ends between blocks, where
      // inserting would create new paragraphs.
      const { from, to } = TextSelection.between(
        tr.doc.resolve(tr.selection.from),
        tr.doc.resolve(tr.selection.to),
      )
      // Close first, so inserting the opening marker does not shift the closing position.
      tr.insertText(close, to)
      tr.insertText(open, from)
      tr.setSelection(TextSelection.create(tr.doc, from + open.length, to + open.length))
      return true
    })
    .run()
}

/**
 * Wraps the selection in a cloze, `{{cN::…}}`, numbered one past the highest in the field
 * (or reusing the highest with `sameNumber`, for several blanks on one card).
 */
function wrapInCloze(editor: Editor, sameNumber = false): boolean {
  const next = nextClozeNumber(editor.getHTML())
  const n = sameNumber ? Math.max(1, next - 1) : next
  return wrapSelection(editor, `{{c${n}::`, '}}')
}

/** Wraps the selection in inline maths, `\( … \)`, which KaTeX draws on cards. */
function wrapInMath(editor: Editor): boolean {
  return wrapSelection(editor, '\\(', '\\)')
}

const CLOZE_ACTION: ToolbarAction = {
  id: 'cloze',
  label: { th: 'ซ่อนคำ', en: 'Cloze' },
  shortcut: 'Shift+C',
  hint: (mod, locale) =>
    locale === 'en'
      ? `Select text to hide; each number creates 1 card · add a hint with {{c1::Tokyo::city}} · ${mod}+Shift+Alt+C hides another word on the same card`
      : `เลือกคำที่จะซ่อน แต่ละช่องได้ 1 การ์ด · ใส่คำใบ้ได้ เช่น {{c1::โตเกียว::เมือง}} · ${mod}+Shift+Alt+C ซ่อนอีกคำในการ์ดเดียวกัน`,
  icon: SquareDashedText,
  run: (e) => wrapInCloze(e),
}

const CLOZE_ACTIONS = [CLOZE_ACTION, ...ACTIONS]

/** Placeholder whose text lives in per-editor storage, so it can change after creation. */
const LivePlaceholder = Placeholder.extend({
  addStorage: () => ({ text: '' }),
}).configure({ placeholder: ({ editor }) => placeholderStorage(editor)?.text ?? '' })

function placeholderStorage(editor: Editor): { text: string } | undefined {
  return (editor.storage as unknown as Record<string, { text: string } | undefined>)
    .placeholder
}

/** The editor's HTML, or '' when it has no content (TipTap reports `<p></p>`). */
function editorValue(editor: Editor): string {
  return editor.isEmpty
    ? ''
    : editor
        .getHTML()
        .replace(/<span data-editor-sound="">(\[sound:[^\]]+\])<\/span>/g, '$1')
}

/**
 * TipTap rich-text field: bold, italic, underline, strike, inline code, lists, quotes, code
 * blocks, and `Mod+Shift+M` to wrap the selection in maths. Controlled through `value` (HTML) and `onChange`. `Mod+Enter` calls
 * `onSubmit`. Label it by passing the id of a visible label element as `labelId`. With
 * `cloze`, adds a "hide word" button: `Mod+Shift+C` makes a new cloze, `Mod+Shift+Alt+C`
 * one with the same number as the last.
 */
export function RichTextEditor({
  labelId,
  value,
  onChange,
  onSubmit,
  placeholder,
  cloze = false,
  ref,
  className,
}: {
  labelId: string
  value: string
  onChange: (html: string) => void
  onSubmit?: () => void
  placeholder?: string
  cloze?: boolean
  ref?: Ref<RichTextEditorHandle>
  className?: string
}) {
  const onChangeRef = useRef(onChange)
  const onSubmitRef = useRef(onSubmit)
  const clozeRef = useRef(cloze)
  useEffect(() => {
    onChangeRef.current = onChange
    onSubmitRef.current = onSubmit
    clozeRef.current = cloze
  }, [onChange, onSubmit, cloze])

  const [editorShortcuts] = useState(() =>
    Extension.create({
      name: 'editorShortcuts',
      addKeyboardShortcuts() {
        return {
          'Mod-Enter': () => {
            onSubmitRef.current?.()
            return true
          },
          'Mod-Shift-m': () => wrapInMath(this.editor),
        }
      },
    }),
  )

  const [clozeShortcuts] = useState(() =>
    Extension.create({
      name: 'clozeShortcuts',
      addKeyboardShortcuts() {
        return {
          'Mod-Shift-c': () => clozeRef.current && wrapInCloze(this.editor),
          'Mod-Shift-Alt-c': () => clozeRef.current && wrapInCloze(this.editor, true),
        }
      },
    }),
  )

  const [initialContent] = useState(() => soundMarkup(value))
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        horizontalRule: false,
        link: false,
        dropcursor: false,
      }),
      LivePlaceholder,
      StoredImage,
      StoredSound,
      ImagePasteDrop,
      editorShortcuts,
      // Always registered; does nothing unless `cloze` is set (the note type can change).
      clozeShortcuts,
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        class:
          'rich-content min-h-28 px-4 py-3 text-base text-foreground focus:outline-none',
      },
    },
    onUpdate: ({ editor: current }) => onChangeRef.current(editorValue(current)),
  })

  // The editor is created once, but the placeholder changes with the note type: store the
  // new text, then set the selection where it already is, which redraws the placeholder.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const storage = placeholderStorage(editor)
    if (!storage || storage.text === (placeholder ?? '')) return
    storage.text = placeholder ?? ''
    editor.view.dispatch(editor.state.tr.setSelection(editor.state.selection))
  }, [editor, placeholder])

  // Follow outside changes to `value` (e.g. the form clearing after a save).
  useEffect(() => {
    if (editor && value !== editorValue(editor)) {
      editor.commands.setContent(soundMarkup(value), { emitUpdate: false })
    }
  }, [editor, value])

  useImperativeHandle(ref, () => ({ focus: () => editor?.commands.focus('end') }), [
    editor,
  ])

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-input bg-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30',
        className,
      )}
    >
      {editor && <Toolbar editor={editor} actions={cloze ? CLOZE_ACTIONS : ACTIONS} />}
      <EditorContent editor={editor} />
    </div>
  )
}

/** One tab stop for the toolbar actions; arrow keys, Home and End move between visible buttons. */
function Toolbar({ editor, actions }: { editor: Editor; actions: ToolbarAction[] }) {
  const { locale, t } = useT()
  const [focusIndex, setFocusIndex] = useState(0)
  const [moreOpen, setMoreOpen] = useState(false)
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])
  const modKey = modKeyLabel()
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      actions.map((action) => action.isActive?.(current) ?? false),
  })
  const hasActiveSecondary = actions.some(
    (action, index) => action.secondary && (active?.[index] ?? false),
  )

  function visibleIndices(): number[] {
    const indices: number[] = []
    for (let i = 0; i < actions.length; i++) {
      const button = buttonsRef.current[i]
      if (!button) continue
      if (getComputedStyle(button).display === 'none') continue
      indices.push(i)
    }
    return indices
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const visible = visibleIndices()
    if (visible.length === 0) return
    const pos = visible.indexOf(focusIndex)
    const currentPos = pos === -1 ? 0 : pos
    const lastPos = visible.length - 1
    const nextPos =
      event.key === 'ArrowRight'
        ? currentPos === lastPos
          ? 0
          : currentPos + 1
        : event.key === 'ArrowLeft'
          ? currentPos === 0
            ? lastPos
            : currentPos - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? lastPos
              : null
    if (nextPos === null) return
    const next = visible[nextPos]
    if (next === undefined) return
    event.preventDefault()
    setFocusIndex(next)
    buttonsRef.current[next]?.focus()
  }

  return (
    <TooltipProvider>
      <div className="flex items-start gap-0.5 border-b border-border bg-muted/40 px-1 py-1.5 sm:items-center sm:gap-0">
        <div
          role="toolbar"
          tabIndex={-1}
          aria-label={t('จัดรูปแบบข้อความ', 'Text formatting')}
          onKeyDown={handleKeyDown}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 sm:gap-0"
        >
          {actions.map((action, index) => {
            const Icon = action.icon
            const pressed = active?.[index] ?? false
            const hiddenOnPhone = Boolean(action.secondary && !moreOpen)
            return (
              <Tooltip
                key={action.id}
                content={<ActionTip action={action} modKey={modKey} locale={locale} />}
              >
                <button
                  ref={(node) => {
                    buttonsRef.current[index] = node
                  }}
                  type="button"
                  tabIndex={index === focusIndex ? 0 : -1}
                  aria-label={action.label[locale]}
                  aria-pressed={action.isActive ? pressed : undefined}
                  // Keep the text selection: act on click without stealing focus first.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setFocusIndex(index)
                    action.run(editor)
                  }}
                  className={cn(
                    'inline-flex h-8 min-w-6 flex-1 items-center justify-center gap-1 rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:h-9 pointer-coarse:min-w-8 sm:pointer-coarse:h-10 sm:pointer-coarse:min-w-8',
                    action.secondary && 'max-sm:order-2 max-sm:min-w-9 max-sm:flex-none',
                    hiddenOnPhone && 'max-sm:hidden',
                    pressed && 'bg-secondary text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </button>
              </Tooltip>
            )
          })}
        </div>
        <button
          type="button"
          aria-expanded={moreOpen}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (moreOpen && actions[focusIndex]?.secondary) setFocusIndex(0)
            setMoreOpen(!moreOpen)
          }}
          className={cn(
            'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:hidden pointer-coarse:h-9',
            (moreOpen || hasActiveSecondary) && 'bg-secondary text-foreground',
          )}
        >
          <span>{t('เพิ่ม', 'More')}</span>
          <span className="sr-only">{t(' เครื่องมือจัดรูปแบบ', ' formatting tools')}</span>
          <ChevronDown
            className={cn('size-3.5 transition-transform', moreOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
      </div>
    </TooltipProvider>
  )
}

/** Tooltip text for a toolbar button: its name, shortcut and a short how-to. */
function ActionTip({
  action,
  modKey,
  locale,
}: {
  action: ToolbarAction
  modKey: string
  locale: Locale
}) {
  return (
    <>
      <span className="font-semibold">{action.label[locale]}</span>
      {action.shortcut && (
        <kbd className="ml-2 rounded-md bg-background/15 px-1.5 py-0.5 font-mono text-[11px]">
          {modKey}+{action.shortcut}
        </kbd>
      )}
      {action.hint && (
        <span className="mt-1 block text-background/80">
          {action.hint(modKey, locale)}
        </span>
      )}
    </>
  )
}
