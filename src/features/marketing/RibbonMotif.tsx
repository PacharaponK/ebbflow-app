import { cn } from '@/lib/utils'

const STRIPE_COLORS = [
  '#A78BFA', // violet
  '#3E63DD', // royal blue
  '#F06CA8', // pink
  '#35C98E', // green
  '#F5A63B', // orange
] as const

const STRIPE_OFFSETS = [0, 10, 20, 30, 40] as const

/**
 * Sweeping five-stripe ribbon arc across the top of the hero,
 * curving down behind the transparent nav.
 */
export function HeroRibbonArc({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -top-20 left-1/2 w-[max(100%,1440px)] -translate-x-1/2 select-none',
        className,
      )}
    >
      <svg
        viewBox="0 0 1440 210"
        fill="none"
        preserveAspectRatio="none"
        className="h-[190px] w-full sm:h-[210px]"
      >
        {STRIPE_COLORS.map((color, i) => {
          const dy = STRIPE_OFFSETS[i] ?? i * 10
          return (
            <path
              key={color}
              d={`M -40 ${56 + dy} C 380 ${126 + dy}, 1020 ${120 + dy}, 1480 ${28 + dy}`}
              stroke={color}
              strokeWidth={7.5}
              strokeLinecap="round"
              className="animate-ribbon-draw"
              style={{ animationDelay: `${i * 75}ms` }}
            />
          )
        })}
      </svg>
    </div>
  )
}

/**
 * Vertical parallel stripe runs framing the left and right edges
 * of the closing CTA panel.
 */
export function CtaSideRibbons() {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 96 420"
        fill="none"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-y-0 left-0 hidden h-full w-20 select-none md:block lg:w-24"
      >
        {STRIPE_COLORS.map((color, i) => {
          const dx = STRIPE_OFFSETS[i] ?? i * 10
          return (
            <path
              key={color}
              d={`M ${14 + dx} -16 C ${4 + dx} 118, ${34 + dx} 274, ${12 + dx} 436`}
              stroke={color}
              strokeWidth={7}
              strokeLinecap="round"
            />
          )
        })}
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 96 420"
        fill="none"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-20 select-none md:block lg:w-24"
      >
        {STRIPE_COLORS.map((color, i) => {
          const dx = STRIPE_OFFSETS[i] ?? i * 10
          return (
            <path
              key={color}
              d={`M ${82 - dx} -16 C ${92 - dx} 118, ${62 - dx} 274, ${84 - dx} 436`}
              stroke={color}
              strokeWidth={7}
              strokeLinecap="round"
            />
          )
        })}
      </svg>
    </>
  )
}

/**
 * Full-width five-stripe wave transitioning smoothly from cream into the dark footer.
 */
export function FooterRibbonWave({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none -mb-px w-full overflow-hidden select-none',
        className,
      )}
    >
      <svg
        viewBox="0 0 1440 160"
        fill="none"
        preserveAspectRatio="none"
        className="block h-24 w-full sm:h-36"
      >
        <path
          d="M -20 96 C 360 28, 980 144, 1460 56 L 1460 164 L -20 164 Z"
          fill="var(--kage-footer)"
        />
        {STRIPE_COLORS.map((color, i) => {
          const dy = (STRIPE_OFFSETS[i] ?? i * 10) * 0.88
          return (
            <path
              key={color}
              d={`M -20 ${58 + dy} C 360 ${-10 + dy}, 980 ${106 + dy}, 1460 ${18 + dy}`}
              stroke={color}
              strokeWidth={7.5}
              strokeLinecap="round"
            />
          )
        })}
      </svg>
    </div>
  )
}
