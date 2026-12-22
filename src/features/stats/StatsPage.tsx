import { useLiveQuery } from 'dexie-react-hooks'
import { useId, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ScrollBox } from '@/components/ScrollBox'
import { Seo } from '@/components/Seo'
import { RATINGS } from '@/db/types'
import { labelClass, panelClass } from '@/features/app-shell/styles'
import { RATING_NAMES_BY_LOCALE } from '@/features/cards/labels'
import { buildDeckTree, flattenTree, leafName } from '@/lib/deck-tree'
import { intlLocale, type Locale, tx, useT } from '@/lib/i18n'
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
import { Select } from '@/components/ui/select'

const ROLLOVER = DEFAULT_ROLLOVER_HOUR
const PERIODS_BY_LOCALE = {
  th: [
    { days: 30, label: '30 วัน' },
    { days: 90, label: '3 เดือน' },
    { days: 365, label: '1 ปี' },
  ],
  en: [
    { days: 30, label: '30 days' },
    { days: 90, label: '3 months' },
    { days: 365, label: '1 year' },
  ],
} as const

const REVIEW_SERIES_BY_LOCALE: Record<Locale, Series[]> = {
  th: [
    { key: 'new', name: 'ใหม่', color: 'var(--viz-new)' },
    { key: 'learning', name: 'กำลังเรียน', color: 'var(--viz-learning)' },
    { key: 'review', name: 'ทบทวน', color: 'var(--viz-review)' },
    { key: 'relearning', name: 'เรียนซ้ำ', color: 'var(--viz-relearning)' },
  ],
  en: [
    { key: 'new', name: 'New', color: 'var(--viz-new)' },
    { key: 'learning', name: 'Learning', color: 'var(--viz-learning)' },
    { key: 'review', name: 'Review', color: 'var(--viz-review)' },
    { key: 'relearning', name: 'Relearning', color: 'var(--viz-relearning)' },
  ],
}

const FORECAST_SERIES_BY_LOCALE: Record<Locale, Series[]> = {
  th: [
    { key: 'learning', name: 'กำลังเรียน', color: 'var(--viz-learning)' },
    { key: 'young', name: `ระยะห่างไม่ถึง ${MATURE_DAYS} วัน`, color: 'var(--viz-review)' },
    { key: 'mature', name: `ระยะห่าง ${MATURE_DAYS} วันขึ้นไป`, color: 'var(--viz-mature)' },
  ],
  en: [
    { key: 'learning', name: 'Learning', color: 'var(--viz-learning)' },
    { key: 'young', name: `Young (< ${MATURE_DAYS}d)`, color: 'var(--viz-review)' },
    { key: 'mature', name: `Mature (${MATURE_DAYS}d+)`, color: 'var(--viz-mature)' },
  ],
}

const BAR_BY_LOCALE: Record<Locale, Series[]> = {
  th: [{ key: 'count', name: 'การ์ด', color: 'var(--viz-bar)' }],
  en: [{ key: 'count', name: 'Cards', color: 'var(--viz-bar)' }],
}

const GROUP_NAMES_BY_LOCALE: Record<Locale, Record<ButtonGroup, string>> = {
  th: {
    learning: 'ระหว่างเรียน',
    young: `ระยะห่างไม่ถึง ${MATURE_DAYS} วัน`,
    mature: `ระยะห่าง ${MATURE_DAYS} วันขึ้นไป`,
  },
  en: {
    learning: 'Learning',
    young: `Young (< ${MATURE_DAYS} days)`,
    mature: `Mature (${MATURE_DAYS}+ days)`,
  },
}

const percent = (value: number | null, digits = 1) =>
  value === null ? '–' : `${(value * 100).toFixed(digits).replace(/\.0$/, '')}%`

/** The calendar date of a learning day `offset` days from today's. */
function dayDate(now: number, offset: number): Date {
  const date = new Date(learningDayStart(now, ROLLOVER))
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

function formatNumber(value: number, locale: Locale): string {
  return value.toLocaleString(intlLocale(locale))
}

function bucketLabel(bucket: Bucket, unit: string, locale: Locale): string {
  return bucket.to === null
    ? tx(
        locale,
        `${formatNumber(bucket.from, locale)}${unit} ขึ้นไป`,
        `${formatNumber(bucket.from, locale)}${unit}+`,
      )
    : `${formatNumber(bucket.from, locale)}–${formatNumber(bucket.to, locale)}${unit}`
}

const stabilityLabel = (bucket: Bucket, locale: Locale) =>
  bucket.from >= 365
    ? tx(locale, '1 ปีขึ้นไป', '1+ year')
    : bucketLabel(bucket, tx(locale, ' วัน', ' days'), locale)

/** How you study and how your memory stands: for every deck, or one deck and its children. */
export function StatsPage() {
  const { locale, t } = useT()
  const periods = PERIODS_BY_LOCALE[locale]
  const reviewSeries = REVIEW_SERIES_BY_LOCALE[locale]
  const forecastSeries = FORECAST_SERIES_BY_LOCALE[locale]
  const groupNames = GROUP_NAMES_BY_LOCALE[locale]
  const ratingNames = RATING_NAMES_BY_LOCALE[locale]
  const number = (value: number) => formatNumber(value, locale)

  const formatters = useMemo(() => {
    const tag = intlLocale(locale)
    return {
      shortDate: new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' }),
      longDate: new Intl.DateTimeFormat(tag, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      monthName: new Intl.DateTimeFormat(tag, { month: 'short' }),
    }
  }, [locale])

  const [params, setParams] = useSearchParams()
  const deckParam = params.get('deck')
  const days = periods.find((p) => String(p.days) === params.get('days'))?.days ?? 30
  const periodLabel = periods.find((p) => p.days === days)!.label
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
        reviewSeries.map((s) => [
          s.key,
          slice.reduce((sum, day) => sum + day[s.key as keyof typeof day], 0),
        ]),
      )
      rows.unshift({
        label: formatters.shortDate.format(first),
        title: week
          ? tx(
              locale,
              `สัปดาห์ที่เริ่ม ${formatters.longDate.format(first)}`,
              `Week of ${formatters.longDate.format(first)}`,
            )
          : formatters.longDate.format(first),
        values,
      })
    }
    return rows
  }, [stats, days, now, reviewSeries, formatters, locale])

  return (
    <>
      <Seo
        title={t('สถิติ', 'Statistics')}
        description={t(
          'สถิติการทบทวนของคุณใน Ebbflow',
          'Your review and memory statistics in Ebbflow',
        )}
        locale={locale}
        noindex
      />
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-5 sm:gap-6 sm:px-10 sm:py-10">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            {t('สถิติ', 'Statistics')}
          </h1>
        </div>

        {/* One row of filters; everything below follows it. */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-28 flex-1 flex-col gap-1.5">
            <label htmlFor={deckFieldId} className={labelClass}>
              {t('สำรับ', 'Deck')}
            </label>
            <Select
              id={deckFieldId}
              className="px-3 py-2 sm:px-4"
              value={deckKnown ? (deckParam ?? '') : ''}
              onValueChange={(next) => setParam('deck', next || null)}
              options={[
                { value: '', label: t('ทุกสำรับ', 'All decks') },
                ...options.map((option) => ({ value: option.id, label: option.label })),
              ]}
            />
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className={`${labelClass} mb-1.5`}>{t('ช่วงเวลา', 'Range')}</legend>
            <div className="inline-flex rounded-full bg-secondary p-1">
              {periods.map((period) => (
                <label
                  key={period.days}
                  className={cn(
                    'cursor-pointer rounded-full px-2.5 py-1.5 text-sm font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:px-4',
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
            <span className="sr-only">{t('กำลังโหลด…', 'Loading…')}</span>
          </div>
        ) : data.cards.length === 0 ? (
          <section aria-labelledby="stats-overview" className={panelClass}>
            <h2
              id="stats-overview"
              className="font-display text-2xl font-bold tracking-tight"
            >
              {t('ภาพรวม', 'Overview')}
            </h2>
            <p className="mt-3">
              {t(
                'เพิ่มการ์ดแล้วเริ่มทบทวน เพื่อดูความคืบหน้าที่นี่',
                'Add cards and start reviewing to see your progress here.',
              )}{' '}
              <Link
                className="text-primary underline"
                to={deckParam && deckKnown ? `/app/decks/${deckParam}` : '/app'}
              >
                {t('ไปที่สำรับเพื่อเพิ่มการ์ด', 'Open deck to add cards')}
              </Link>
            </p>
          </section>
        ) : (
          <>
            <section aria-labelledby="stats-overview" className={panelClass}>
              <h2
                id="stats-overview"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {t('ภาพรวม', 'Overview')}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
                <StatTile
                  label={t('วันนี้', 'Today')}
                  value={t(
                    `${number(stats.today.total)}\u00a0ครั้ง`,
                    `${number(stats.today.total)}`,
                  )}
                  note={
                    stats.today.total > 0
                      ? t(
                          `ใช้เวลา ${formatDuration(stats.today.durationMs, locale)}`,
                          `Time spent: ${formatDuration(stats.today.durationMs, locale)}`,
                        )
                      : t('ยังไม่ได้ทบทวน', 'No reviews yet')
                  }
                />
                <StatTile
                  label={t('เรียนต่อเนื่อง', 'Streak')}
                  value={t(
                    `${number(stats.yearSummary.streak)}\u00a0วัน`,
                    `${number(stats.yearSummary.streak)}\u00a0${stats.yearSummary.streak === 1 ? 'day' : 'days'}`,
                  )}
                  note={t(
                    `ได้เรียน ${number(stats.summary.daysStudied)} จาก ${number(days)} วันล่าสุด`,
                    `Studied ${number(stats.summary.daysStudied)} of last ${number(days)} days`,
                  )}
                />
                <StatTile
                  label={t(`ทบทวนใน ${periodLabel}`, `Reviews (${periodLabel})`)}
                  value={t(
                    `${number(stats.summary.answers)}\u00a0ครั้ง`,
                    `${number(stats.summary.answers)}`,
                  )}
                  note={t(
                    `ใช้เวลารวม ${formatDuration(stats.summary.durationMs, locale)}`,
                    `Total time: ${formatDuration(stats.summary.durationMs, locale)}`,
                  )}
                />
                <StatTile
                  label={t('ตอบถูกเมื่อถึงกำหนด', 'True retention')}
                  value={percent(share(stats.retention.all))}
                  note={
                    stats.retention.all.total > 0
                      ? t(
                          `${number(stats.retention.all.passed)} จาก ${number(stats.retention.all.total)} ครั้ง`,
                          `${number(stats.retention.all.passed)} of ${number(stats.retention.all.total)} reviews`,
                        )
                      : t('ยังไม่มีการ์ดที่ถึงรอบทบทวน', 'No scheduled reviews yet')
                  }
                />
              </div>
              <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground">
                {t(
                  `การ์ดทั้งหมด ${number(stats.counts.total)} ใบ: ยังไม่ได้เรียน ${number(stats.counts.new)} · กำลังเรียน ${number(stats.counts.learning)} · ระยะห่างไม่ถึง ${MATURE_DAYS} วัน ${number(stats.counts.young)} · ${MATURE_DAYS} วันขึ้นไป ${number(stats.counts.mature)}${stats.counts.suspended > 0 ? ` · พักไว้ ${number(stats.counts.suspended)}` : ''}`,
                  `${number(stats.counts.total)} total cards: ${number(stats.counts.new)} new · ${number(stats.counts.learning)} learning · ${number(stats.counts.young)} young (< ${MATURE_DAYS}d) · ${number(stats.counts.mature)} mature (${MATURE_DAYS}d+)${stats.counts.suspended > 0 ? ` · ${number(stats.counts.suspended)} suspended` : ''}`,
                )}
              </p>
            </section>

            <section aria-labelledby="stats-activity" className={panelClass}>
              <h2
                id="stats-activity"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {days > 90
                  ? t('การทบทวนรายสัปดาห์', 'Weekly reviews')
                  : t('การทบทวนรายวัน', 'Daily reviews')}
              </h2>
              <p className="mt-1 mb-2 text-sm text-muted-foreground">
                {t('แยกตามสถานะของการ์ดก่อนตอบ', 'Grouped by card state before answering')}
              </p>
              <ColumnChart
                label={t(
                  `จำนวนครั้งที่ตอบ${days > 90 ? 'ต่อสัปดาห์' : 'ต่อวัน'} ใน ${periodLabel}`,
                  `${days > 90 ? 'Weekly' : 'Daily'} reviews over ${periodLabel}`,
                )}
                rowHeading={days > 90 ? t('สัปดาห์ที่เริ่ม', 'Week of') : t('วัน', 'Day')}
                rows={activityRows}
                series={reviewSeries}
                unit={t('ครั้ง', 'reviews')}
              />
            </section>

            <section aria-labelledby="stats-calendar" className={panelClass}>
              <h2
                id="stats-calendar"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {t('ปฏิทินการเรียน', 'Study calendar')}
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                {t(
                  `ได้เรียน ${number(stats.yearSummary.daysStudied)} จาก 365 วันที่ผ่านมา`,
                  `Studied ${number(stats.yearSummary.daysStudied)} of the past 365 days`,
                )}
              </p>
              <CalendarHeatmap
                label={t(
                  `ได้เรียน ${stats.yearSummary.daysStudied} จาก 365 วันที่ผ่านมา`,
                  `Studied ${stats.yearSummary.daysStudied} of the past 365 days`,
                )}
                days={stats.year.map((day) => ({
                  date: dayDate(now, day.offset),
                  count: day.total,
                }))}
                formatDay={(date) => formatters.longDate.format(date)}
                formatMonth={(date) => formatters.monthName.format(date)}
              />
              <TableView
                caption={t('จำนวนครั้งที่ตอบในแต่ละเดือน', 'Reviews per month')}
                head={
                  locale === 'en'
                    ? ['Month', 'Days studied', 'Reviews']
                    : ['เดือน', 'วันที่ได้เรียน', 'ครั้ง']
                }
                rows={monthRows(stats.year, now, locale)}
              />
            </section>

            <section aria-labelledby="stats-forecast" className={panelClass}>
              <h2
                id="stats-forecast"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {t('การ์ดที่จะถึงกำหนดใน 30 วัน', '30-day review forecast')}
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                {t(
                  'วันนี้รวมการ์ดที่เลยกำหนดมาแล้ว ไม่นับการ์ดที่ยังไม่ได้เรียน',
                  'Today includes overdue cards. New cards are excluded.',
                )}
              </p>
              <ColumnChart
                label={t(
                  'จำนวนการ์ดที่จะถึงกำหนดในแต่ละวัน 30 วันข้างหน้า',
                  'Cards due per day over the next 30 days',
                )}
                rowHeading={t('วัน', 'Day')}
                rows={stats.forecast.map((day) => {
                  const date = dayDate(now, day.offset)
                  return {
                    label:
                      day.offset === 0
                        ? t('วันนี้', 'Today')
                        : formatters.shortDate.format(date),
                    title:
                      day.offset === 0
                        ? t('วันนี้', 'Today')
                        : formatters.longDate.format(date),
                    values: {
                      learning: day.learning,
                      young: day.young,
                      mature: day.mature,
                    },
                  }
                })}
                series={forecastSeries}
                unit={t('ใบ', 'cards')}
              />
            </section>

            <section aria-labelledby="stats-answers" className={panelClass}>
              <h2
                id="stats-answers"
                className="font-display text-2xl font-bold tracking-tight"
              >
                {t('การตอบ', 'Answer buttons')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  '"ตอบถูก" คือไม่ได้กด "อีกครั้ง" นับเฉพาะการ์ดที่ถึงรอบทบทวนแล้ว ไม่นับระหว่างเรียน',
                  '"Passed" means anything other than "Again", counted on review cards only (not learning steps).',
                )}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
                <StatTile
                  label={t(`ระยะห่างไม่ถึง ${MATURE_DAYS} วัน`, `Young (< ${MATURE_DAYS}d)`)}
                  value={percent(share(stats.retention.young))}
                  note={t(
                    `ตอบถูก ${number(stats.retention.young.passed)} จาก ${number(stats.retention.young.total)} ครั้ง`,
                    `Passed ${number(stats.retention.young.passed)} of ${number(stats.retention.young.total)}`,
                  )}
                />
                <StatTile
                  label={t(`ระยะห่าง ${MATURE_DAYS} วันขึ้นไป`, `Mature (${MATURE_DAYS}d+)`)}
                  value={percent(share(stats.retention.mature))}
                  note={t(
                    `ตอบถูก ${number(stats.retention.mature.passed)} จาก ${number(stats.retention.mature.total)} ครั้ง`,
                    `Passed ${number(stats.retention.mature.passed)} of ${number(stats.retention.mature.total)}`,
                  )}
                />
                <StatTile
                  label={t('เวลาตอบเฉลี่ย', 'Average answer time')}
                  value={
                    stats.times.mean === null
                      ? '–'
                      : formatDuration(stats.times.mean, locale)
                  }
                  note={t(
                    'คำตอบที่นานเกิน 1 นาทีนับเป็น 1 นาที',
                    'Answers over 1 minute are capped at 1 minute',
                  )}
                />
                <StatTile
                  label={t('เวลาตอบตรงกลาง', 'Median answer time')}
                  value={
                    stats.times.median === null
                      ? '–'
                      : formatDuration(stats.times.median, locale)
                  }
                  note={t(
                    'ครึ่งหนึ่งของคำตอบเร็วกว่านี้',
                    'Half of your answers are faster than this',
                  )}
                />
              </div>
              <ScrollBox className="mt-5">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <caption className="sr-only">
                    {t(
                      'จำนวนครั้งที่กดปุ่มคำตอบแต่ละปุ่ม',
                      'Answer button presses by card maturity',
                    )}
                  </caption>
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className="px-2 py-2 font-semibold sm:px-3">
                        {t('ปุ่มที่กด', 'Button')}
                      </th>
                      {RATINGS.map((rating) => (
                        <th
                          key={rating}
                          scope="col"
                          className="px-2 py-2 text-right font-semibold sm:px-3"
                        >
                          {ratingNames[rating]}
                        </th>
                      ))}
                      <th
                        scope="col"
                        className="px-2 py-2 text-right font-semibold sm:px-3"
                      >
                        {t('ตอบถูก', 'Passed')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(groupNames) as ButtonGroup[]).map((group) => {
                      const counts = stats.buttons[group]
                      const total = RATINGS.reduce((sum, r) => sum + counts[r], 0)
                      return (
                        <tr key={group} className="border-b border-border last:border-0">
                          <th
                            scope="row"
                            className="min-w-24 px-2 py-2 font-normal sm:px-3"
                          >
                            {groupNames[group]}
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
                {t('ความจำของการ์ด', 'Card memory')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  `ค่าที่ FSRS ใช้จัดตาราง สำหรับการ์ดที่เคยตอบแล้ว${spread ? ` ${number(spread.cards)} ใบ` : ''} ไม่นับการ์ดที่พักไว้`,
                  `FSRS scheduling state across${spread ? ` ${number(spread.cards)}` : ''} reviewed cards, excluding suspended cards.`,
                )}
              </p>
              {!spread ? (
                <div
                  aria-busy="true"
                  className="mt-4 h-48 animate-pulse rounded-2xl bg-muted"
                >
                  <span className="sr-only">{t('กำลังคำนวณ…', 'Calculating…')}</span>
                </div>
              ) : spread.cards === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  {t(
                    'ยังไม่มีการ์ดที่เคยตอบ ลองทบทวนสักสองสามใบแล้วกลับมาดูอีกครั้ง',
                    'No reviewed cards yet. Review a few cards and check back.',
                  )}
                </p>
              ) : (
                <>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <StatTile
                      label={t('ความเสถียรเฉลี่ย (S)', 'Average stability (S)')}
                      value={t(
                        `${number(Math.round(spread.averages!.stability))} วัน`,
                        `${number(Math.round(spread.averages!.stability))} days`,
                      )}
                      note={t(
                        'จำนวนวันที่โอกาสจำได้ลดลงเหลือ 90%',
                        'Days until recall drops to 90%',
                      )}
                    />
                    <StatTile
                      label={t('ความยากเฉลี่ย (D)', 'Average difficulty (D)')}
                      value={`${Math.round(spread.averages!.difficulty)}%`}
                      note={t(
                        'ยิ่งสูง ความเสถียรยิ่งเพิ่มช้า',
                        'Higher means stability grows more slowly',
                      )}
                    />
                    <StatTile
                      label={t('โอกาสจำได้ตอนนี้ (R)', 'Average recall now (R)')}
                      value={`${Math.round(spread.averages!.retrievability)}%`}
                      note={t('เฉลี่ยของทุกการ์ดที่เคยตอบ', 'Mean across all reviewed cards')}
                    />
                  </div>
                  <div className="mt-6 grid gap-8 lg:grid-cols-3">
                    <Histogram
                      title={t('ความเสถียร', 'Stability')}
                      buckets={spread.stability}
                      labelOf={(b) => stabilityLabel(b, locale)}
                      shortLabel={(b) =>
                        b.from >= 365 ? t('1ปี+', '1y+') : number(b.from)
                      }
                    />
                    <Histogram
                      title={t('ความยาก', 'Difficulty')}
                      buckets={spread.difficulty}
                      labelOf={(b) => `${b.from}–${b.from + 10}%`}
                      shortLabel={(b) => `${b.from}`}
                    />
                    <Histogram
                      title={t('โอกาสจำได้ตอนนี้', 'Recall now')}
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
  const { locale, t } = useT()
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ColumnChart
        label={t(`จำนวนการ์ดตาม${title}`, `Cards by ${title.toLowerCase()}`)}
        rowHeading={t('ช่วง', 'Range')}
        rows={buckets.map((bucket) => ({
          label: shortLabel(bucket),
          title: labelOf(bucket),
          values: { count: bucket.count },
        }))}
        series={BAR_BY_LOCALE[locale]}
        unit={t('ใบ', 'cards')}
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
  locale: Locale,
): [string, number, number][] {
  const formatter = new Intl.DateTimeFormat(intlLocale(locale), {
    month: 'long',
    year: 'numeric',
  })
  const months = new Map<string, { label: string; days: number; answers: number }>()
  for (const day of year) {
    const date = dayDate(now, day.offset)
    const key = `${date.getFullYear()}-${date.getMonth()}`
    const month = months.get(key) ?? {
      label: formatter.format(date),
      days: 0,
      answers: 0,
    }
    if (day.total > 0) month.days++
    month.answers += day.total
    months.set(key, month)
  }
  return [...months.values()].toReversed().map((m) => [m.label, m.days, m.answers])
}
