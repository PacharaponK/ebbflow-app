import { FileUp } from 'lucide-react'
import { useRef } from 'react'
import { secondaryButton } from '@/features/app-shell/styles'
import { cn } from '@/lib/utils'

/**
 * A file button: a real file input inside a label, so it works with the keyboard and screen
 * readers, and shows the focus ring on the label. Picking the same file again works too.
 */
export function FilePicker({
  label,
  accept,
  disabled,
  onPick,
  className,
}: {
  label: string
  accept: string
  disabled?: boolean
  onPick: (file: File) => void
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <label
      className={cn(
        secondaryButton,
        'cursor-pointer has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      <FileUp className="size-4" aria-hidden="true" />
      {label}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (inputRef.current) inputRef.current.value = ''
          if (file) onPick(file)
        }}
      />
    </label>
  )
}
