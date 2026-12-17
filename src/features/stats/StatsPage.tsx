import { useLiveQuery } from 'dexie-react-hooks'
import { useId, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ScrollBox } from '@/components/ScrollBox'
import { Seo } from '@/components/Seo'
import { RATINGS } from '@/db/types'
import { fieldClass, labelClass, panelClass } from '@/features/app-shell/styles'
import { RATING_NAMES } from '@/features/cards/labels'
import { buildDeckTree, flattenTree, leafName } from '@/lib/deck-tree'
import {
  type Bucket,
  type ButtonGroup,
  MATURE_DAYS,
  memorySpread,
  pageFigures,
  share,
  YEAR_DAYS,
} from '@/lib/stats'
import { DAY_MS, formatDuration, learningDayStart } from '@/lib/time'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'
import { DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import {
  CalendarHeatmap,
  type ColumnRow,
  ColumnChart,
  type Series,
  StatTile,
  TableView,
} from './charts'
import { loadStatsData, useRecall } from './stats-data'
import { timed, timedAsync } from '@/lib/perf'

const ROLLOVER = DEFAULT_ROLLOVER_HOUR
const PERIODS = [
  { days: 30, label: '30 วัน' },
  { days: 90, label: '3 เดือน' },
  { days: 365, label: '1 ปี' },
] as const

const REVIEW_SERIES: Series[] = [
  { key: 'new', name: 'ใหม่', color: 'var(--viz-new)' },
  { key: 'learning', name: 'กำลังเรียน', color: 'var(--viz-learning)' },
  { key: 'review', name: 'ทบทวน', color: 'var(--viz-review)' },
  { key: 'relearning', name: 'เรียนซ้ำ', color: 'var(--viz-relearning)' },
]
const FORECAST_SERIES: Series[] = [
  { key: 'learning', name: 'กำลังเรียน', color: 'var(--viz-learning)' },
  { key: 'young', name: `ระยะห่างไม่ถึง ${MATURE_DAYS} วัน`, color: 'var(--viz-review)' },
  { key: 'mature', name: `ระยะห่าง ${MATURE_DAYS} วันขึ้นไป`, color: 'var(--viz-mature)' },
]
const BAR: Series[] = [{ key: 'count', name: 'การ์ด', color: 'var(--viz-bar)' }]

const GROUP_NAMES: Record<ButtonGroup, string> = {
  learning: 'ระหว่างเรียน',
  young: `ระยะห่างไม่ถึง ${MATURE_DAYS} วัน`,
  mature: `ระยะห่าง ${MATURE_DAYS} วันขึ้นไป`,
}

const shortDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' })
const longDate = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const monthName = new Intl.DateTimeFormat('th-TH', { month: 'short' })
const number = (value: number) => value.toLocaleString('th-TH')
const percent = (value: number | null, digits = 1) =>
  value === null ? '–' : `${(value * 100).toFixed(digits).replace(/\.0$/, '')}%`

/** The calendar date of a learning day `offset` days from today's. */
function dayDate(now: number, offset: number): Date {
  const date = new Date(learningDayStart(now, ROLLOVER))
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

function bucketLabel(bucket: Bucket, unit: string): string {
  return bucket.to === null
    ? `${number(bucket.from)}${unit} ขึ้นไป`
    : `${number(bucket.from)}–${number(bucket.to)}${unit}`
}

const stabilityLabel = (bucket: Bucket) =>
  bucket.from >= 365 ? '1 ปีขึ้นไป' : bucketLabel(bucket, ' วัน')

/** How you study and how your memory stands: for every deck, or one deck and its children. */
export function StatsPage() {
  const [params, setParams] = useSearchParams()
  const deckParam = params.get('deck')
  const days = PERIODS.find((p) => String(p.days) === params.get('days'))?.days ?? 30
  const now = useNow(60_000)
  // The longest period shown is a year; a day more absorbs a daylight-saving hour. Fixed
  // for the whole learning day, so the answers are not read again every minute.
  const since = learningDayStart(now, ROLLOVER) - (YEAR_DAYS + 1) * DAY_MS
  const data = useLiveQuery(
    () => timedAsync('stats-load', () => loadStatsData(deckParam, since)),
    [deckParam, since],
  )
  const recall = useRecall(data, now)
  const deckFieldId = useId()

  const options = useMemo(
    () =>
      data
        ? flattenTree(buildDeckTree(data.decks)).map((node) => ({
            id: node.deck.id,
            label: `${'  '.repeat(node.depth)}${leafName(node.deck.name)}`,
          }))
        : [],
    [data],
  )
  const deckKnown = deckParam === null || options.some((o) => o.id === deckParam)

  const stats = useMemo(
    () =>
      data
        ? timed('stats-compute', () =>
            pageFigures(data.cards, data.logs, now, days, ROLLOVER),
          )
        : null,
    [data, now, days],
  )
  const spread = useMemo(
    () =>
      data && recall
        ? timed('stats-memory', () => memorySpread(data.cards, recall))
        : null,
    [data, recall],
  )

  function setParam(name: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(name)
    else next.set(name, value)
    setParams(next, { replace: true })
  }

  // Long periods are shown by week so the columns stay readable.
  const activityRows: ColumnRow[] = useMemo(() => {
    if (!stats) return []
    const week = days > 90
    const rows: ColumnRow[] = []
    const step = week ? 7 : 1
    for (let end = stats.activity.length; end > 0; end -= step) {
      const slice = stats.activity.slice(Math.max(0, end - step), end)
      const first = dayDate(now, slice[0]!.offset)
      const values = Object.fromEntries(
        REVIEW_SERIES.map((s) => [
          s.key,
          slice.reduce((sum, day) => sum + day[s.key as keyof typeof day], 0),
        ]),
      )
      rows.unshift({
        label: shortDate.format(first),
        title: week ? `สัปดาห์ที่เริ่ม ${longDate.format(first)}` : longDate.format(first),
        values,
      })
    }
    return rows
  }, [stats, days, now])

  return (
    <>
      <Seo title="สถิติ" description="สถิติการทบทวนของคุณใน Ebbflow" noindex />
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10 sm:px-10 sm:py-14">
        <div>
          <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
            สถิติ
          </h1>
          <p className="mt-2 text-muted-foreground">
            ทบทวนไปเท่าไร จำได้แม่นแค่ไหน และมีอะไรรออยู่ข้างหน้า
          </p>
        </div>

        {/* One row of filters; everything below follows it. */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex min-w-56 flex-col gap-1.5">
            <label htmlFor={deckFieldId} className={labelClass}>
              สำรับ
            </label>
            <select
              id={deckFieldId}
              className={cn(fieldClass, 'py-2')}
              value={deckKnown ? (deckParam ?? '') : ''}
              onChange={(event) => setParam('deck', event.target.value || null)}
            >
              <option value="">ทุกสำรับ</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className={`${labelClass} mb-1.5`}>ช่วงเวลา</legend>
            <div className="inline-flex rounded-full bg-secondary p-1">
              {PERIODS.map((period) => (
                <label
                  key={period.days}
                  className={cn(
                    'cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                    days === period.days
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <input
                    type="radio"
                    name="period"
                    className="sr-only"
                    checked={days === period.days}
                    onChange={() => setParam('days', String(period.days))}
                  />
                  {period.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {!stats || !data ? (
          <div aria-busy="true" className="h-96 animate-pulse rounded-[24px] bg-muted">
            <span className="sr-only">กำลังโหลด…</span>
          </div>
        ) : (
          <>
            <section aria-labelledby="stats-overview" className={panelClass}>
              <h2
                id="stats-overview"
                className="font-display text-2xl font-bold tracking-tight"
              >
                ภาพรวม
              </h2>
              {data.cards.length === 0 && (
                <p className="mt-3">
                  ยังไม่มีการ์ดในสำรับนี้{' '}
                  <Link
                    className="text-primary underline"
                    to={deckParam && deckKnown ? `/app/decks/${deckParam}` : '/app'}
                  >
                    ไปที่สำรับเพื่อเพิ่มการ์ด
                  </Link>
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label="วันนี้"
                  value={`${number(stats.today.total)} ครั้ง`}
                  note={
                    stats.today.total > 0
                      ? `ใช้เวลา ${formatDuration(stats.today.durationMs)}`
                      : 'ยังไม่ได้ทบทวน'
                  }
                />
                <StatTile
                  label="เรียนต่อเนื่อง"
                  value={`${number(stats.yearSummary.streak)} วัน`}
                  note={`ได้เรียน ${number(stats.summary.daysStudied)} จาก ${number(days)} วันล่าสุด`}
                />
                <StatTile
                  label={`ทบทวนใน ${PERIODS.find((p) => p.days === days)!.label}`}
                  value={`${number(stats.summary.answers)} ครั้ง`}
                  note={`ใช้เวลารวม ${formatDuration(stats.summary.durationMs)}`}
                />
                <StatTile
                  label="ตอบถูกเมื่อถึงกำหนด"
                  value={percent(share(stats.retention.all))}
                  note={
                    stats.retention.all.total > 0
                      ? `${number(stats.retention.all.passed)} จาก ${number(stats.retention.all.total)} ครั้ง`
                      : 'ยังไม่มีการ์ดที่ถึงรอบทบทวน'
                  }
                />
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                การ์ดทั้งหมด {number(stats.counts.total)} ใบ: ยังไม่ได้เรียน{' '}
                {number(stats.counts.new)} · กำลังเรียน {number(stats.counts.learning)} ·
                ระยะห่างไม่ถึง {MATURE_DAYS} วัน {number(stats.counts.young)} · {MATURE_DAYS}{' '}
                วันขึ้นไป {number(stats.counts.mature)}
                {stats.counts.suspended > 0 &&
                  ` · พักไว้ ${number(stats.counts.suspended)}`}
              </p>
            </section>

            <section aria-labelledby="stats-activity" className={panelClass}>
              <h2
                id="stats-activity"
                className="font-display text-2xl font-bold tracking-tight"
              >
                การทบทวน{days > 90 ? 'รายสัปดาห์' : 'รายวัน'}
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                แยกตามสถานะของการ์ดก่อนตอบ
              </p>
              <ColumnChart
                label={`จำนวนครั้งที่ตอบ${days > 90 ? 'ต่อสัปดาห์' : 'ต่อวัน'} ใน ${PERIODS.find((p) => p.days === days)!.label}`}
                rowHeading={days > 90 ? 'สัปดาห์ที่เริ่ม' : 'วัน'}
                rows={activityRows}
                series={REVIEW_SERIES}
                unit="ครั้ง"
              />
            </section>

            <section aria-labelledby="stats-calendar" className={panelClass}>
              <h2
                id="stats-calendar"
                className="font-display text-2xl font-bold tracking-tight"
              >
                ปฏิทินการเรียน
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                ได้เรียน {number(stats.yearSummary.daysStudied)} จาก 365 วันที่ผ่านมา
              </p>
              <CalendarHeatmap
                label={`ได้เรียน ${stats.yearSummary.daysStudied} จาก 365 วันที่ผ่านมา`}
                days={stats.year.map((day) => ({
                  date: dayDate(now, day.offset),
                  count: day.total,
                }))}
                formatDay={(date) => longDate.format(date)}
                formatMonth={(date) => monthName.format(date)}
              />
              <TableView
                caption="จำนวนครั้งที่ตอบในแต่ละเดือน"
                head={['เดือน', 'วันที่ได้เรียน', 'ครั้ง']}
                rows={monthRows(stats.year, now)}
              />
            </section>

            <section aria-labelledby="stats-forecast" className={panelClass}>
              <h2
                id="stats-forecast"
                className="font-display text-2xl font-bold tracking-tight"
              >
                การ์ดที่จะถึงกำหนดใน 30 วัน
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                วันนี้รวมการ์ดที่เลยกำหนดมาแล้ว ไม่นับการ์ดที่ยังไม่ได้เรียน
              </p>
              <ColumnChart
                label="จำนวนการ์ดที่จะถึงกำหนดในแต่ละวัน 30 วันข้างหน้า"
                rowHeading="วัน"
                rows={stats.forecast.map((day) => {
                  const date = dayDate(now, day.offset)
                  return {
                    label: day.offset === 0 ? 'วันนี้' : shortDate.format(date),
                    title: day.offset === 0 ? 'วันนี้' : longDate.format(date),
                    values: {
                      learning: day.learning,
                      young: day.young,
                      mature: day.mature,
                    },
                  }
                })}
                series={FORECAST_SERIES}
                unit="ใบ"
              />
            </section>

            <section aria-labelledby="stats-answers" className={panelClass}>
              <h2
                id="stats-answers"
                className="font-display text-2xl font-bold tracking-tight"
              >
                การตอบ
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                &quot;ตอบถูก&quot; คือไม่ได้กด &quot;อีกครั้ง&quot; นับเฉพาะการ์ดที่ถึงรอบทบทวนแล้ว
                ไม่นับระหว่างเรียน
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  label={`ระยะห่างไม่ถึง ${MATURE_DAYS} วัน`}
                  value={percent(share(stats.retention.young))}
                  note={`ตอบถูก ${number(stats.retention.young.passed)} จาก ${number(stats.retention.young.total)} ครั้ง`}
                />
                <StatTile
                  label={`ระยะห่าง ${MATURE_DAYS} วันขึ้นไป`}
                  value={percent(share(stats.retention.mature))}
                  note={`ตอบถูก ${number(stats.retention.mature.passed)} จาก ${number(stats.retention.mature.total)} ครั้ง`}
                />
                <StatTile
                  label="เวลาตอบเฉลี่ย"
                  value={
                    stats.times.mean === null ? '–' : formatDuration(stats.times.mean)
                  }
                  note="คำตอบที่นานเกิน 1 นาทีนับเป็น 1 นาที"
                />
                <StatTile
                  label="เวลาตอบตรงกลาง"
                  value={
                    stats.times.median === null ? '–' : formatDuration(stats.times.median)
                  }
                  note="ครึ่งหนึ่งของคำตอบเร็วกว่านี้"
                />
              </div>
              <ScrollBox className="mt-5">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <caption className="sr-only">จำนวนครั้งที่กดปุ่มคำตอบแต่ละปุ่ม</caption>
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className="px-2 py-2 font-semibold sm:px-3">
                        ปุ่มที่กด
                      </th>
                      {RATINGS.map((rating) => (
                        <th
                          key={rating}
                          scope="col"
                          className="px-2 py-2 text-right font-semibold sm:px-3"
                        >
                          {RATING_NAMES[rating]}
                        </th>
                      ))}
                      <th
                        scope="col"
                        className="px-2 py-2 text-right font-semibold sm:px-3"
                      >
                        ตอบถูก
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(GROUP_NAMES) as ButtonGroup[]).map((group) => {
                      const counts = stats.buttons[group]
                      const total = RATINGS.reduce((sum, r) => sum + counts[r], 0)
                      return (
                        <tr key={group} className="border-b border-border last:border-0">
                          <th
                            scope="row"
                            className="min-w-24 px-2 py-2 font-normal sm:px-3"
                          >
                            {GROUP_NAMES[group]}
                          </th>
                          {RATINGS.map((rating) => (
                            <td
                              key={rating}
                              className="px-2 py-2 text-right tabular-nums sm:px-3"
                            >
                              {number(counts[rating])}
                            </td>
                          ))}
                          <td className="px-2 py-2 text-right tabular-nums sm:px-3">
                            {percent(total === 0 ? null : (total - counts[1]) / total)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </ScrollBox>
            </section>

            <section aria-labelledby="stats-memory" className={panelClass}>
              <h2
                id="stats-memory"
                className="font-display text-2xl font-bold tracking-tight"
              >
                ความจำของการ์ด
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                ค่าที่ FSRS ใช้จัดตาราง สำหรับการ์ดที่เคยตอบแล้ว{' '}
                {spread ? `${number(spread.cards)} ใบ` : ''} ไม่นับการ์ดที่พักไว้
              </p>
              {!spread ? (
                <div
                  aria-busy="true"
                  className="mt-4 h-48 animate-pulse rounded-2xl bg-muted"
                >
                  <span className="sr-only">กำลังคำนวณ…</span>
                </div>
              ) : spread.cards === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  ยังไม่มีการ์ดที่เคยตอบ ลองทบทวนสักสองสามใบแล้วกลับมาดูอีกครั้ง
                </p>
              ) : (
                <>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <StatTile
                      label="ความเสถียรเฉลี่ย (S)"
                      value={`${number(Math.round(spread.averages!.stability))} วัน`}
                      note="จำนวนวันที่โอกาสจำได้ลดลงเหลือ 90%"
                    />
                    <StatTile
                      label="ความยากเฉลี่ย (D)"
                      value={`${Math.round(spread.averages!.difficulty)}%`}
                      note="ยิ่งสูง ความเสถียรยิ่งเพิ่มช้า"
                    />
                    <StatTile
                      label="โอกาสจำได้ตอนนี้ (R)"
                      value={`${Math.round(spread.averages!.retrievability)}%`}
                      note="เฉลี่ยของทุกการ์ดที่เคยตอบ"
                    />
                  </div>
                  <div className="mt-6 grid gap-8 lg:grid-cols-3">
                    <Histogram
                      title="ความเสถียร"
                      buckets={spread.stability}
                      labelOf={stabilityLabel}
                      shortLabel={(b) => (b.from >= 365 ? '1ปี+' : number(b.from))}
                    />
                    <Histogram
                      title="ความยาก"
                      buckets={spread.difficulty}
                      labelOf={(b) => `${b.from}–${b.from + 10}%`}
                      shortLabel={(b) => `${b.from}`}
                    />
                    <Histogram
                      title="โอกาสจำได้ตอนนี้"
                      buckets={spread.retrievability}
                      labelOf={(b) => `${b.from}–${b.from + 10}%`}
                      shortLabel={(b) => `${b.from}`}
                    />
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </section>
    </>
  )
}

function Histogram({
  title,
  buckets,
  labelOf,
  shortLabel,
}: {
  title: string
  buckets: Bucket[]
  labelOf: (bucket: Bucket) => string
  shortLabel: (bucket: Bucket) => string
}) {
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ColumnChart
        label={`จำนวนการ์ดตาม${title}`}
        rowHeading="ช่วง"
        rows={buckets.map((bucket) => ({
          label: shortLabel(bucket),
          title: labelOf(bucket),
          values: { count: bucket.count },
        }))}
        series={BAR}
        unit="ใบ"
        height={180}
        tickEvery={0}
      />
    </div>
  )
}

/** The year's answers by calendar month, newest first. */
function monthRows(
  year: { offset: number; total: number }[],
  now: number,
): [string, number, number][] {
  const months = new Map<string, { label: string; days: number; answers: number }>()
  for (const day of year) {
    const date = dayDate(now, day.offset)
    const key = `${date.getFullYear()}-${date.getMonth()}`
    const month = months.get(key) ?? {
      label: new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' }).format(
        date,
      ),
      days: 0,
      answers: 0,
    }
    if (day.total > 0) month.days++
    month.answers += day.total
    months.set(key, month)
  }
  return [...months.values()].toReversed().map((m) => [m.label, m.days, m.answers])
}
