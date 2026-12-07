import { useId } from 'react'
import { retrievability } from '@/lib/memory'

const WIDTH = 640
const HEIGHT = 280
const PAD = { top: 16, right: 16, bottom: 34, left: 48 }
const Y_MIN = 0.5
const Y_MAX = 1

/**
 * Illustrative stabilities (days) after each successive review. Real growth depends on the
 * card's difficulty and the rating given; the curve shape itself is FSRS-6's.
 */
const STABILITIES = [2, 5, 12, 28]
const TOTAL_DAYS = STABILITIES.reduce((sum, s) => sum + s, 0)
const STEP = 0.25

const x = (day: number) => PAD.left + (day / TOTAL_DAYS) * (WIDTH - PAD.left - PAD.right)
const y = (r: number) =>
  PAD.top + ((Y_MAX - r) / (Y_MAX - Y_MIN)) * (HEIGHT - PAD.top - PAD.bottom)
const pt = (day: number, r: number) => `${x(day).toFixed(1)},${y(r).toFixed(1)}`

function curvePoints(start: number, length: number, stability: number): string[] {
  const points: string[] = []
  for (let t = 0; t <= length + 1e-9; t += STEP) {
    points.push(pt(start + t, retrievability(t, stability)))
  }
  return points
}

function buildPaths() {
  const reviewed: string[] = []
  const reviews: { day: number; r: number }[] = []
  let start = 0
  for (const stability of STABILITIES) {
    const points = curvePoints(start, stability, stability)
    reviewed.push(`${reviewed.length === 0 ? 'M' : 'L'}${points.join(' L')}`)
    start += stability
    // With a 90% target, each review falls exactly when recall has decayed to 90%.
    reviews.push({ day: start, r: retrievability(stability, stability) })
    reviewed.push(`L${pt(start, 1)}`)
  }
  reviews.pop() // the last point is the chart edge, not a review
  reviewed.pop()

  const unreviewed = `M${curvePoints(0, TOTAL_DAYS, STABILITIES[0] ?? 1).join(' L')}`
  return { reviewed: reviewed.join(' '), unreviewed, reviews }
}

const PATHS = buildPaths()
const Y_TICKS = [1, 0.9, 0.7, 0.5]
const X_TICKS = [0, 10, 20, 30, 40]

export function ForgettingCurveChart({ className }: { className?: string }) {
  const titleId = useId()
  const descId = useId()

  return (
    <figure className={className}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        className="h-auto w-full"
      >
        <title id={titleId}>Forgetting curves with and without spaced reviews</title>
        <desc id={descId}>
          Without review, the chance of recalling a card keeps falling, to about 61% after
          seven weeks. With reviews scheduled each time recall drops to 90%, memory is
          restored and each decline is slower than the last, so the gaps between reviews
          grow: 2, 5, then 12 days.
        </desc>

        {Y_TICKS.map((r) => (
          <g key={r}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(r)}
              y2={y(r)}
              stroke={r === 0.9 ? 'var(--color-brand)' : 'var(--color-border)'}
              strokeDasharray={r === 0.9 ? '4 4' : undefined}
              strokeWidth={1}
            />
            <text
              x={PAD.left - 8}
              y={y(r) + 4}
              textAnchor="end"
              className="fill-muted-foreground font-mono text-[11px]"
              fill={r === 0.9 ? 'var(--color-brand)' : undefined}
            >
              {Math.round(r * 100)}%
            </text>
          </g>
        ))}
        {X_TICKS.map((d) => (
          <text
            key={d}
            x={x(d)}
            y={HEIGHT - PAD.bottom + 20}
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[11px]"
          >
            {d === 0 ? 'day 0' : d}
          </text>
        ))}

        <path
          d={PATHS.unreviewed}
          fill="none"
          stroke="var(--color-ink-faint)"
          strokeWidth={1.5}
          strokeDasharray="2 4"
          strokeLinecap="round"
        />
        <path
          d={PATHS.reviewed}
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth={1.75}
          strokeLinejoin="round"
        />
        {PATHS.reviews.map((review) => (
          <circle
            key={review.day}
            cx={x(review.day)}
            cy={y(review.r)}
            r={4}
            fill="var(--color-brand)"
          />
        ))}
      </svg>
      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-0.5 w-5 bg-foreground" /> With reviews
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2 rounded-full bg-brand" /> Review, at
          90% recall
        </span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-0 w-5 border-t border-dashed border-ink-faint"
          />
          No reviews
        </span>
      </figcaption>
    </figure>
  )
}
