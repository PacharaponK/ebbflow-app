import type { ReactNode } from 'react'
import { Select as SelectPrimitive } from 'radix-ui'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SelectOption {
  value: string
  label: ReactNode
  disabled?: boolean
}

/** Radix keeps '' for "nothing chosen", so an option whose value is '' goes by this. */
const EMPTY = '__ebbflow-empty__'

/**
 * A dropdown in the Ebbflow style: the list opens as a card under the field, with the
 * chosen option ticked. It is a combobox to screen readers and works by keyboard
 * (arrows, typing the first letters, Enter, Escape). Name it with a <label htmlFor={id}>
 * or aria-label.
 */
export function Select({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  size = 'default',
  disabled,
  required,
  name,
  className,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: SelectOption[]
  placeholder?: ReactNode
  size?: 'default' | 'sm'
  disabled?: boolean
  required?: boolean
  name?: string
  className?: string
  'aria-label'?: string
  'aria-describedby'?: string
}) {
  const hasEmpty = options.some((option) => option.value === '')
  const toRadix = (v: string) => (v === '' && hasEmpty ? EMPTY : v)

  return (
    <SelectPrimitive.Root
      value={toRadix(value)}
      onValueChange={(next) => onValueChange(next === EMPTY ? '' : next)}
      disabled={disabled}
      required={required}
      name={name}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        className={cn(
          'group flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-input bg-card text-left text-foreground transition-[border-color,box-shadow,background-color] duration-150',
          'hover:border-[color-mix(in_oklab,var(--foreground)_30%,var(--input))] hover:bg-[color-mix(in_oklab,var(--card),var(--secondary)_35%)]',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none',
          'data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/30',
          'disabled:cursor-not-allowed disabled:opacity-55 data-placeholder:text-ink-faint',
          size === 'sm' ? 'px-2.5 py-1.5 text-sm font-semibold' : 'px-4 py-2.5 text-base',
          className,
        )}
      >
        <span className="min-w-0 truncate">
          <SelectPrimitive.Value placeholder={placeholder} />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            aria-hidden="true"
            className="size-4.5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            'relative z-50 flex max-h-(--radix-select-content-available-height) max-w-[calc(100vw-1.5rem)] min-w-[max(var(--radix-select-trigger-width),10rem)] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground',
            'shadow-[0_2px_0_rgba(46,10,46,0.04),0_18px_40px_-16px_rgba(46,10,46,0.28)] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6)]',
            'origin-(--radix-select-content-transform-origin) data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
          )}
        >
          <SelectPrimitive.ScrollUpButton className="flex h-7 cursor-default items-center justify-center text-muted-foreground">
            <ChevronUp aria-hidden="true" className="size-4" />
          </SelectPrimitive.ScrollUpButton>
          {/* The options fill the card, however wide the field is (the tick sits at its right edge). */}
          <SelectPrimitive.Viewport className="w-full p-1.5">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value === '' ? EMPTY : option.value}
                disabled={option.disabled}
                className={cn(
                  'relative flex cursor-pointer items-center gap-2 rounded-xl py-2.5 pr-10 pl-3 text-[0.9375rem] text-foreground outline-none select-none',
                  'data-highlighted:bg-secondary data-[state=checked]:font-semibold',
                  'data-disabled:cursor-default data-disabled:text-ink-faint data-disabled:data-highlighted:bg-transparent',
                  'pointer-coarse:py-3',
                )}
              >
                <span className="min-w-0 break-words">
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                </span>
                <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="flex h-7 cursor-default items-center justify-center text-muted-foreground">
            <ChevronDown aria-hidden="true" className="size-4" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
