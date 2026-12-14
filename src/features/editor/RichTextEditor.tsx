import { Placeholder } from '@tiptap/extensions'
import {
  EditorContent,
  Extension,
  useEditor,
  useEditorState,
  type Editor,
} from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import {
  Bold,
  Code,
  Italic,
  List,
  ListOrdered,
  Quote,
  SquareCode,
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
import { modKeyLabel } from '@/lib/platform'
import { cn } from '@/lib/utils'

export interface RichTextEditorHandle {
  focus: () => void
}

interface ToolbarAction {
  id: string
  label: string
  shortcut?: string
  icon: LucideIcon
  isActive: (editor: Editor) => boolean
  run: (editor: Editor) => void
}

const ACTIONS: ToolbarAction[] = [
  {
    id: 'bold',
    label: 'ตัวหนา',
    shortcut: 'B',
    icon: Bold,
    isActive: (e) => e.isActive('bold'),
    run: (e) => e.chain().focus().toggleBold().run(),
  },
  {
    id: 'italic',
    label: 'ตัวเอียง',
    shortcut: 'I',
    icon: Italic,
    isActive: (e) => e.isActive('italic'),
    run: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    id: 'underline',
    label: 'ขีดเส้นใต้',
    shortcut: 'U',
    icon: Underline,
    isActive: (e) => e.isActive('underline'),
    run: (e) => e.chain().focus().toggleUnderline().run(),
  },
  {
    id: 'strike',
    label: 'ขีดฆ่า',
    icon: Strikethrough,
    isActive: (e) => e.isActive('strike'),
    run: (e) => e.chain().focus().toggleStrike().run(),
  },
  {
    id: 'code',
    label: 'โค้ด',
    shortcut: 'E',
    icon: Code,
    isActive: (e) => e.isActive('code'),
    run: (e) => e.chain().focus().toggleCode().run(),
  },
  {
    id: 'bulletList',
    label: 'รายการแบบจุด',
    icon: List,
    isActive: (e) => e.isActive('bulletList'),
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'orderedList',
    label: 'รายการแบบตัวเลข',
    icon: ListOrdered,
    isActive: (e) => e.isActive('orderedList'),
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'blockquote',
    label: 'ข้อความอ้างอิง',
    icon: Quote,
    isActive: (e) => e.isActive('blockquote'),
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'codeBlock',
    label: 'บล็อกโค้ด',
    icon: SquareCode,
    isActive: (e) => e.isActive('codeBlock'),
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
  },
]

/** The editor's HTML, or '' when it has no content (TipTap reports `<p></p>`). */
function editorValue(editor: Editor): string {
  return editor.isEmpty ? '' : editor.getHTML()
}

/**
 * TipTap rich-text field: bold, italic, underline, strike, inline code, lists, quotes and
 * code blocks. Controlled through `value` (HTML) and `onChange`. `Mod+Enter` calls
 * `onSubmit`. Label it by passing the id of a visible label element as `labelId`.
 */
export function RichTextEditor({
  labelId,
  value,
  onChange,
  onSubmit,
  placeholder,
  ref,
  className,
}: {
  labelId: string
  value: string
  onChange: (html: string) => void
  onSubmit?: () => void
  placeholder?: string
  ref?: Ref<RichTextEditorHandle>
  className?: string
}) {
  const onChangeRef = useRef(onChange)
  const onSubmitRef = useRef(onSubmit)
  useEffect(() => {
    onChangeRef.current = onChange
    onSubmitRef.current = onSubmit
  }, [onChange, onSubmit])

  const [submitShortcut] = useState(() =>
    Extension.create({
      name: 'submitShortcut',
      addKeyboardShortcuts: () => ({
        'Mod-Enter': () => {
          onSubmitRef.current?.()
          return true
        },
      }),
    }),
  )

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        horizontalRule: false,
        link: false,
        dropcursor: false,
      }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
      submitShortcut,
    ],
    content: value,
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

  // Follow outside changes to `value` (e.g. the form clearing after a save).
  useEffect(() => {
    if (editor && value !== editorValue(editor)) {
      editor.commands.setContent(value, { emitUpdate: false })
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
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}

/** One tab stop for the whole toolbar; arrow keys, Home and End move between buttons. */
function Toolbar({ editor }: { editor: Editor }) {
  const [focusIndex, setFocusIndex] = useState(0)
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])
  const modKey = modKeyLabel()
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ACTIONS.map((action) => action.isActive(current)),
  })

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = ACTIONS.length - 1
    const next =
      event.key === 'ArrowRight'
        ? focusIndex === last
          ? 0
          : focusIndex + 1
        : event.key === 'ArrowLeft'
          ? focusIndex === 0
            ? last
            : focusIndex - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (next === null) return
    event.preventDefault()
    setFocusIndex(next)
    buttonsRef.current[next]?.focus()
  }

  return (
    <div
      role="toolbar"
      tabIndex={-1}
      aria-label="จัดรูปแบบข้อความ"
      onKeyDown={handleKeyDown}
      className="flex flex-wrap gap-0.5 border-b border-border bg-muted/40 px-2 py-1.5"
    >
      {ACTIONS.map((action, index) => {
        const Icon = action.icon
        const pressed = active?.[index] ?? false
        const title = action.shortcut
          ? `${action.label} (${modKey}+${action.shortcut})`
          : action.label
        return (
          <button
            key={action.id}
            ref={(node) => {
              buttonsRef.current[index] = node
            }}
            type="button"
            tabIndex={index === focusIndex ? 0 : -1}
            aria-label={action.label}
            aria-pressed={pressed}
            title={title}
            // Keep the text selection: act on click without stealing focus first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setFocusIndex(index)
              action.run(editor)
            }}
            className={cn(
              'inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
              pressed && 'bg-secondary text-foreground',
            )}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        )
      })}
    </div>
  )
}
