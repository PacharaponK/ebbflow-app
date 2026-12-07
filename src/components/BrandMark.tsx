import { cn } from '@/lib/utils'

/** The two-wave Ebbflow mark from docs/redesign.html. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 14"
      fill="none"
      aria-hidden="true"
      className={cn('h-3.5 w-5', className)}
    >
      <path
        d="M1.5 5.2C4.2 1.8 7.5 1.8 10 5.2C12.5 8.6 15.8 8.6 18.5 5.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M1.5 9.8C4.2 6.4 7.5 6.4 10 9.8C12.5 13.2 15.8 13.2 18.5 9.8"
        stroke="var(--color-brand)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
