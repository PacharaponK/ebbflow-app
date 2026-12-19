import { useId } from 'react'
import { useT } from '@/lib/i18n'
import { retrievability } from '@/lib/memory'

const WIDTH = 380
const HEIGHT = 220
const PAD = { top: 16, right: 12, bottom: 34, left: 56 }
const Y_MIN = 0.5
const Y_MAX = 1

/** Sample stabilities (days) after each review; curve shape follows FSRS-6. */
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
    // At 90% target retention, each review occurs exactly when retrievability hits 90%.
    reviews.push({ day: start, r: retrievability(stability, stability) })
    reviewed.push(`L${pt(start, 1)}`)
  }
  reviews.pop()
  reviewed.pop()

  const unreviewed = `M${curvePoints(0, TOTAL_DAYS, STABILITIES[0] ?? 1).join(' L')}`
  return { reviewed: reviewed.join(' '), unreviewed, reviews }
}

const PATHS = buildPaths()
const Y_TICKS = [1, 0.9, 0.7, 0.5]
const X_TICKS = [0, 10, 20, 30, 40]

export function ForgettingCurveChart({ className }: { className?: string }) {
  const { t } = useT()
  const titleId = useId()
  const descId = useId()

  return (
    <figure className={className}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        className="mx-auto h-auto w-full max-w-lg"
      >
        <title id={titleId}>
          {t(
            'เส้นโค้งแห่งการลืมเมื่อทบทวนและไม่ทบทวน',
            'Forgetting curve with and without scheduled reviews',
          )}
        </title>
        <desc id={descId}>
          {t(
            'หากไม่ทบทวน โอกาสจำได้จะลดลงต่อเนื่องเหลือราว 61% หลังผ่านไปเจ็ดสัปดาห์ แต่เมื่อทบทวนทุกครั้งที่ความจำลดลงเหลือ 90% ความจำจะถูกฟื้นฟูและเสื่อมช้าลงเรื่อยๆ ทำให้ระยะห่างขยายเป็น 2, 5 และ 12 วัน',
            'Without review, recall drops continuously to about 61% after seven weeks. Reviewing whenever recall reaches 90% refreshes memory and slows decay, growing intervals from 2 to 5 to 12 days.',
          )}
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
              className="fill-muted-foreground text-[17px] tabular-nums sm:text-xs"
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
            className="fill-muted-foreground text-[17px] tabular-nums sm:text-xs"
          >
            {d === 0 ? t('วันที่ 0', 'Day 0') : d}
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
          <span aria-hidden="true" className="h-0.5 w-5 bg-foreground" />{' '}
          {t('ทบทวนตามตาราง', 'Reviewed on schedule')}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-brand" />{' '}
          {t('ทบทวนเมื่อความจำเหลือ 90%', 'Review at 90% recall')}
        </span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-0 w-5 border-t border-dashed border-ink-faint"
          />
          {t('ไม่ได้ทบทวน', 'Not reviewed')}
        </span>
      </figcaption>
    </figure>
  )
}
