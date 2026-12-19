import { useId } from 'react'
import { cn } from '@/lib/utils'

const STRIPE_COLORS = [
  '#A78BFA', // violet
  '#3E63DD', // royal blue
  '#F06CA8', // pink
  '#35C98E', // green
  '#F5A63B', // orange
] as const

const STRIPE_OFFSETS = [0, 10, 20, 30, 40] as const
const HERO_STRIPE_OFFSETS = [0, 17, 34, 51, 68] as const

const HERO_ARC = {
  p0: { x: -40, y: 96 },
  p1: { x: 620, y: 224 },
  p2: { x: 1300, y: 198 },
  p3: { x: 1960, y: 38 },
} as const

function heroStripePath(dy: number) {
  return `M ${HERO_ARC.p0.x} ${HERO_ARC.p0.y + dy} C ${HERO_ARC.p1.x} ${HERO_ARC.p1.y + dy}, ${HERO_ARC.p2.x} ${HERO_ARC.p2.y + dy}, ${HERO_ARC.p3.x} ${HERO_ARC.p3.y + dy}`
}

function cubicPoint(t: number, dy = 0) {
  const mt = 1 - t
  const mt2 = mt * mt
  const t2 = t * t
  const a = mt2 * mt
  const b = 3 * mt2 * t
  const c = 3 * mt * t2
  const d = t2 * t
  return {
    x:
      Math.round(
        (a * HERO_ARC.p0.x + b * HERO_ARC.p1.x + c * HERO_ARC.p2.x + d * HERO_ARC.p3.x) *
          10,
      ) / 10,
    y:
      Math.round(
        (a * (HERO_ARC.p0.y + dy) +
          b * (HERO_ARC.p1.y + dy) +
          c * (HERO_ARC.p2.y + dy) +
          d * (HERO_ARC.p3.y + dy)) *
          10,
      ) / 10,
  }
}

function sparklePath(cx: number, cy: number, r: number) {
  return `M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z`
}

const RIBBON_NODES = [
  { t: 0.24, stripeIndex: 0 },
  { t: 0.37, stripeIndex: 2 },
  { t: 0.5, stripeIndex: 1 },
  { t: 0.63, stripeIndex: 3 },
  { t: 0.76, stripeIndex: 4 },
] as const

const HERO_SPARKLES = [
  { cx: 490, cy: 122, r: 11, fill: '#F5A63B', float: true, delay: '0.4s' },
  { cx: 820, cy: 126, r: 13, fill: 'var(--eb-ink)', float: true, delay: '1.1s' },
  { cx: 1095, cy: 118, r: 9, fill: '#A78BFA', float: true, delay: '1.9s' },
  { cx: 1380, cy: 104, r: 12, fill: '#F06CA8', float: false, delay: '0s' },
  { cx: 390, cy: 268, r: 10, fill: '#3E63DD', float: false, delay: '0s' },
  { cx: 610, cy: 278, r: 13, fill: '#F06CA8', float: true, delay: '0.8s' },
  { cx: 905, cy: 282, r: 10, fill: '#35C98E', float: true, delay: '1.5s' },
  { cx: 1150, cy: 274, r: 12, fill: '#F5A63B', float: true, delay: '2.3s' },
  { cx: 1495, cy: 236, r: 11, fill: 'var(--eb-ink)', float: false, delay: '0s' },
] as const

const HERO_RINGS = [
  { cx: 565, cy: 134, r: 6, stroke: '#A78BFA', opacity: 0.9 },
  { cx: 990, cy: 132, r: 5, stroke: '#35C98E', opacity: 0.9 },
  { cx: 1305, cy: 256, r: 6.5, stroke: '#3E63DD', opacity: 0.85 },
  { cx: 770, cy: 276, r: 5.5, stroke: 'var(--eb-ink)', opacity: 0.35 },
] as const

const HERO_DOTS = [
  { cx: 440, cy: 128, r: 3.5, fill: '#3E63DD', opacity: 0.85 },
  { cx: 865, cy: 114, r: 3, fill: '#F06CA8', opacity: 0.9 },
  { cx: 1035, cy: 278, r: 3.5, fill: 'var(--eb-ink)', opacity: 0.4 },
  { cx: 1430, cy: 248, r: 4, fill: '#35C98E', opacity: 0.85 },
  { cx: 1570, cy: 112, r: 3.5, fill: '#F5A63B', opacity: 0.9 },
] as const

const HERO_PILLS = [
  { x: 655, y: 130, width: 22, height: 7, angle: -14, fill: '#35C98E', opacity: 0.85 },
  { x: 1165, y: 118, width: 24, height: 7, angle: 12, fill: '#3E63DD', opacity: 0.8 },
  { x: 795, y: 282, width: 20, height: 6.5, angle: 16, fill: '#A78BFA', opacity: 0.85 },
] as const

/**
 * Sweeping five-stripe ribbon arc across the top of the hero,
 * curving down behind the transparent nav with editorial spaced-repetition accents.
 */
export function HeroRibbonArc({ className }: { className?: string }) {
  const glowPrefix = useId().replace(/:/g, '')
  const violetGlowId = `${glowPrefix}-violet`
  const pinkGlowId = `${glowPrefix}-pink`
  const orangeGlowId = `${glowPrefix}-orange`

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 -top-20 overflow-hidden select-none',
        className,
      )}
    >
      <svg
        viewBox="0 0 1920 380"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
        className="h-[260px] w-full sm:h-[320px] lg:h-[380px]"
      >
        <defs>
          <radialGradient id={violetGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#A78BFA" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={pinkGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F06CA8" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#F06CA8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={orangeGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5A63B" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#F5A63B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft pastel backdrop glows */}
        <ellipse cx="620" cy="195" rx="340" ry="110" fill={`url(#${violetGlowId})`} />
        <ellipse cx="1010" cy="205" rx="360" ry="115" fill={`url(#${pinkGlowId})`} />
        <ellipse cx="1390" cy="165" rx="300" ry="95" fill={`url(#${orangeGlowId})`} />

        {/* Delicate dashed echo guide-lines */}
        <path
          d={heroStripePath(-20)}
          stroke="var(--eb-ink)"
          strokeOpacity={0.14}
          strokeWidth={1.5}
          strokeDasharray="4 9"
          strokeLinecap="round"
        />
        <path
          d={heroStripePath(88)}
          stroke="var(--eb-ink)"
          strokeOpacity={0.14}
          strokeWidth={1.5}
          strokeDasharray="4 9"
          strokeLinecap="round"
        />

        {/* Subtle warm plum shadow underlay for ribbon depth */}
        <path
          d={heroStripePath(40)}
          stroke="var(--eb-ink)"
          strokeOpacity={0.05}
          strokeWidth={84}
          strokeLinecap="round"
        />

        {/* Bold 5-stripe sweeping arc */}
        {STRIPE_COLORS.map((color, i) => {
          const dy = HERO_STRIPE_OFFSETS[i] ?? i * 17
          return (
            <path
              key={color}
              d={heroStripePath(dy)}
              stroke={color}
              strokeWidth={14}
              strokeLinecap="round"
              className="animate-ribbon-draw"
              style={{ animationDelay: `${i * 75}ms` }}
            />
          )
        })}

        {/* Beaded review-interval nodes seated along the stripes */}
        {RIBBON_NODES.map((node, i) => {
          const color = STRIPE_COLORS[node.stripeIndex]
          const dy = HERO_STRIPE_OFFSETS[node.stripeIndex]
          const pt = cubicPoint(node.t, dy)
          return (
            <g
              key={`${node.t}-${color}`}
              className="animate-ribbon-accent"
              style={{ animationDelay: `${520 + i * 95}ms` }}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={10}
                fill="var(--eb-bg)"
                stroke={color}
                strokeWidth={3.5}
              />
              <circle cx={pt.x} cy={pt.y} r={3.5} fill={color} />
            </g>
          )
        })}

        {/* 4-point editorial sparkles */}
        {HERO_SPARKLES.map((sp, i) => (
          <g
            key={`${sp.cx}-${sp.cy}`}
            className="animate-ribbon-accent"
            style={{ animationDelay: `${560 + i * 55}ms` }}
          >
            <path
              d={sparklePath(sp.cx, sp.cy, sp.r)}
              fill={sp.fill}
              className={sp.float ? 'animate-ribbon-float' : undefined}
              style={sp.float ? { animationDelay: sp.delay } : undefined}
            />
          </g>
        ))}

        {/* Geometric micro-accents: hollow rings, solid dots, and tilted pills */}
        {HERO_RINGS.map((ring, i) => (
          <circle
            key={`${ring.cx}-${ring.cy}`}
            cx={ring.cx}
            cy={ring.cy}
            r={ring.r}
            stroke={ring.stroke}
            strokeOpacity={ring.opacity}
            strokeWidth={2}
            className="animate-ribbon-accent"
            style={{ animationDelay: `${640 + i * 60}ms` }}
          />
        ))}

        {HERO_DOTS.map((dot, i) => (
          <circle
            key={`${dot.cx}-${dot.cy}`}
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r}
            fill={dot.fill}
            fillOpacity={dot.opacity}
            className="animate-ribbon-accent"
            style={{ animationDelay: `${680 + i * 50}ms` }}
          />
        ))}

        {HERO_PILLS.map((pill, i) => {
          const cx = pill.x + pill.width / 2
          const cy = pill.y + pill.height / 2
          return (
            <g
              key={`${pill.x}-${pill.y}`}
              className="animate-ribbon-accent"
              style={{ animationDelay: `${720 + i * 70}ms` }}
            >
              <rect
                x={pill.x}
                y={pill.y}
                width={pill.width}
                height={pill.height}
                rx={999}
                fill={pill.fill}
                fillOpacity={pill.opacity}
                transform={`rotate(${pill.angle} ${cx} ${cy})`}
              />
            </g>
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
              pathLength={2600}
              stroke={color}
              strokeWidth={7}
              strokeLinecap="round"
              className="animate-ribbon-draw"
              style={{ animationDelay: `${i * 75}ms` }}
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
              pathLength={2600}
              stroke={color}
              strokeWidth={7}
              strokeLinecap="round"
              className="animate-ribbon-draw"
              style={{ animationDelay: `${i * 75}ms` }}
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
