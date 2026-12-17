import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { cn } from '@/lib/utils'

/**
 * The stats page's charts. Marks are thin (at most 24 px wide), rounded only at the top
 * of a stack, with a 2 px gap between stacked parts; the grid and axes stay quiet. Every
 * chart has a legend when it shows two or more series, a tooltip, and a table with every
 * value, so nothing depends on hovering or on telling colours apart.
 */

export interface Series {
  key: string
  name: string
  /** A CSS colour, normally one of the --viz-* variables. */
  color: string
}

export interface ColumnRow {
  /** Short label under the column. */
  label: string
  /** Longer label for the tooltip and the table ("10 มี.ค. 2569"). */
  title: string
  values: Record<string, number>
}

const GAP = 2
const RADIUS = 4
const format = (value: number) => value.toLocaleString('th-TH')

interface ShapeProps {
  x?: number
  y?: number
  width?: number
  height?: number
  fill?: string
  payload?: ColumnRow
}

/** One part of a stacked column: rounded when it is the top, a gap when parts lie below. */
function segment(series: readonly Series[], index: number) {
  function Segment(props: unknown) {
    const { x = 0, y = 0, width = 0, height = 0, fill, payload } = props as ShapeProps
    const values = payload?.values ?? {}
    const nonzero = (s: Series) => (values[s.key] ?? 0) > 0
    const isTop = !series.slice(index + 1).some(nonzero)
    const hasBelow = series.slice(0, index).some(nonzero)
    const h = height - (hasBelow ? GAP : 0)
    if (h <= 0 || width <= 0) return <g />
    const r = isTop ? Math.min(RADIUS, width / 2, h) : 0
    const path = [
      `M${x},${y + h}`,
      `V${y + r}`,
      r ? `Q${x},${y} ${x + r},${y}` : '',
      `H${x + width - r}`,
      r ? `Q${x + width},${y} ${x + width},${y + r}` : '',
      `V${y + h}`,
      'Z',
    ].join(' ')
    return <path d={path} fill={fill} />
  }
  return Segment
}

export function Legend({ series }: { series: readonly Series[] }) {
  if (series.length < 2) return null
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-[3px]"
            style={{ backgroundColor: s.color }}
            aria-hidden="true"
          />
          {s.name}
        </li>
      ))}
    </ul>
  )
}

function ColumnTooltip({
  active,
  payload,
  series,
  unit,
}: {
  active?: boolean
  payload?: readonly { payload?: unknown }[]
  series: readonly Series[]
  unit: string
}) {
  const row = payload?.[0]?.payload as ColumnRow | undefined
  if (!active || !row) return null
  const total = series.reduce((sum, s) => sum + (row.values[s.key] ?? 0), 0)
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-sm shadow-md">
      <p className="font-semibold text-foreground">{row.title}</p>
      {series.length > 1 && (
        <p className="text-muted-foreground">
          <span className="font-semibold text-foreground">{format(total)}</span> {unit}
        </p>
      )}
      <ul className="mt-1 flex flex-col gap-0.5">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span
              className="h-0.5 w-3 rounded-full"
              style={{ backgroundColor: s.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-foreground tabular-nums">
              {format(row.values[s.key] ?? 0)}
            </span>
            <span className="text-muted-foreground">{s.name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A data table with every value of a chart, folded away under "ดูเป็นตาราง". */
/** A box that scrolls when its table is too big; it takes focus so the keyboard can scroll it. */
export function ScrollBox({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'overflow-auto rounded-2xl border border-border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        className,
      )}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling area must be reachable by keyboard
      tabIndex={0}
    >
      {children}
    </div>
  )
}

export function TableView({
  caption,
  head,
  rows,
}: {
  caption: string
  head: readonly string[]
  rows: readonly (readonly (string | number)[])[]
}) {
  return (
    <details className="group mt-3 text-sm">
      <summary className="inline-flex cursor-pointer rounded-full px-1 py-0.5 font-medium text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        ดูเป็นตาราง
      </summary>
      <ScrollBox className="mt-2 max-h-80">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-card">
            <tr>
              {head.map((cell, i) => (
                <th
                  key={cell}
                  scope="col"
                  className={cn(
                    'border-b border-border px-3 py-2 font-semibold',
                    i > 0 && 'text-right',
                  )}
                >
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row[0])} className="border-b border-border last:border-0">
                {row.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="px-3 py-1.5 font-normal">
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className="px-3 py-1.5 text-right tabular-nums">
                      {typeof cell === 'number' ? format(cell) : cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
    </details>
  )
}

/** Columns, stacked when there are several series. */
export function ColumnChart({
  label,
  rowHeading,
  rows,
  series,
  unit,
  height = 220,
  tickEvery,
}: {
  /** What the chart shows, for screen readers and the table caption. */
  label: string
  /** What each column is ("วัน", "ช่วง"): the heading of the table's first column. */
  rowHeading: string
  rows: readonly ColumnRow[]
  series: readonly Series[]
  /** The counted thing, for the tooltip total and the table ("ครั้ง", "ใบ"). */
  unit: string
  height?: number
  /** Label every nth column; by default as many as fit. */
  tickEvery?: number
}) {
  const data = rows.map((row) => ({ ...row, ...prefixed(row.values) }))
  // Without a fixed step, labels that would touch are dropped, so narrow screens get fewer.
  const interval = tickEvery ?? 'preserveStart'
  return (
    <figure className="flex flex-col gap-3" aria-label={label}>
      <Legend series={series} />
      {/* Drawn for the eye; screen readers get the same values from the table below. */}
      <div aria-hidden="true" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: -12 }}
            barCategoryGap="20%"
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis
              dataKey="label"
              interval={interval}
              tickLine={false}
              axisLine={{ stroke: 'var(--viz-axis)' }}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              tickFormatter={(value: number) => compact(value)}
            />
            <Tooltip
              cursor={{ fill: 'var(--viz-grid)', opacity: 0.6 }}
              isAnimationActive={false}
              content={<ColumnTooltip series={series} unit={unit} />}
            />
            {series.map((s, index) => (
              <Bar
                key={s.key}
                dataKey={`v_${s.key}`}
                name={s.name}
                stackId="stack"
                fill={s.color}
                maxBarSize={24}
                isAnimationActive={false}
                shape={segment(series, index)}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView
        caption={label}
        head={[
          rowHeading,
          ...series.map((s) => s.name),
          ...(series.length > 1 ? ['รวม'] : []),
        ]}
        rows={rows.map((row) => {
          const cells = series.map((s) => row.values[s.key] ?? 0)
          return [
            row.title,
            ...cells,
            ...(series.length > 1 ? [cells.reduce((a, b) => a + b, 0)] : []),
          ]
        })}
      />
    </figure>
  )
}

function prefixed(values: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(values).map(([key, v]) => [`v_${key}`, v]))
}

/** Axis ticks: in full under 10,000, compact above ("12K"). */
function compact(value: number): string {
  return value >= 10_000 ? `${Math.round(value / 1000)}K` : format(value)
}

/** A figure with a label and an optional note: the form for a single number. */
export function StatTile({
  label,
  value,
  note,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-background/50 p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold text-foreground">{value}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

export interface HeatDay {
  /** Midnight of the calendar day the learning day belongs to. */
  date: Date
  count: number
}

const HEAT = [
  'var(--viz-heat-1)',
  'var(--viz-heat-2)',
  'var(--viz-heat-3)',
  'var(--viz-heat-4)',
]

/** Activity level 0–4: 0 for no answers, then by the quartiles of the active days. */
function heatLevels(counts: readonly number[]): (count: number) => number {
  const active = counts.filter((c) => c > 0).toSorted((a, b) => a - b)
  const at = (q: number) =>
    active[Math.min(active.length - 1, Math.floor(active.length * q))]!
  const edges = active.length === 0 ? [] : [at(0.25), at(0.5), at(0.75)]
  return (count) => (count <= 0 ? 0 : 1 + edges.filter((edge) => count > edge).length)
}

/** A year of answers, one square per day, weeks as columns (Sunday on top). */
export function CalendarHeatmap({
  days,
  label,
  formatDay,
  formatMonth,
}: {
  days: readonly HeatDay[]
  label: string
  formatDay: (date: Date) => string
  formatMonth: (date: Date) => string
}) {
  const level = heatLevels(days.map((day) => day.count))
  const lead = days[0]?.date.getDay() ?? 0
  const cells: (HeatDay | null)[] = [...Array.from({ length: lead }, () => null), ...days]
  const weeks = Math.ceil(cells.length / 7)
  // A month is named above the first week that starts in it.
  const firstOfWeek = Array.from({ length: weeks }, (_, week) =>
    cells.slice(week * 7, week * 7 + 7).find((cell) => cell !== null),
  )
  const months = firstOfWeek.map((first, week) => {
    const previous = firstOfWeek[week - 1]
    return first && (!previous || previous.date.getMonth() !== first.date.getMonth())
      ? formatMonth(first.date)
      : ''
  })
  return (
    <div className="flex flex-col gap-3">
      {/* Scrolls inside its card on narrow screens, showing the latest weeks first; it can
          take focus so the keyboard can scroll it. */}
      <figure
        className="overflow-x-auto rounded-md pb-1 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        dir="rtl"
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling area must be reachable by keyboard
        tabIndex={0}
      >
        <div dir="ltr" className="mr-auto flex w-max flex-col gap-1" aria-hidden="true">
          <div
            className="grid gap-[3px] text-[11px] text-muted-foreground"
            style={{ gridTemplateColumns: `repeat(${weeks}, 11px)` }}
            aria-hidden="true"
          >
            {months.map((month, i) => (
              <span key={i} className="overflow-visible whitespace-nowrap">
                {month}
              </span>
            ))}
          </div>
          <div
            className="grid grid-flow-col grid-rows-7 gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${weeks}, 11px)` }}
          >
            {cells.map((cell, i) =>
              cell === null ? (
                <span key={`lead-${i}`} />
              ) : (
                <span
                  key={cell.date.getTime()}
                  title={`${formatDay(cell.date)}: ${cell.count.toLocaleString('th-TH')} ครั้ง`}
                  className="size-[11px] rounded-[3px]"
                  style={{
                    backgroundColor:
                      level(cell.count) === 0
                        ? 'var(--muted)'
                        : HEAT[level(cell.count) - 1],
                  }}
                />
              ),
            )}
          </div>
        </div>
      </figure>
      <div
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
        aria-hidden="true"
      >
        น้อย
        <span className="size-[11px] rounded-[3px] bg-muted" />
        {HEAT.map((color) => (
          <span
            key={color}
            className="size-[11px] rounded-[3px]"
            style={{ backgroundColor: color }}
          />
        ))}
        มาก
      </div>
    </div>
  )
}
