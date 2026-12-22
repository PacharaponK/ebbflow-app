import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CalendarDays, Pencil, Play } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { listDecks } from '@/db/repositories'
import {
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { ColumnChart } from '@/features/stats/charts'
import { displayDeckName } from '@/lib/deck-tree'
import { intlLocale, useT } from '@/lib/i18n'
import { dayOffset } from '@/lib/stats'
import { formatDuration, formatInterval } from '@/lib/time'
import { useNow } from '@/lib/use-now'
import { DeckPicker } from './DeckPicker'
import { examTime, localDate } from './exam'
import { type ExamPlan, loadExam } from './study-data'

const PLAN_KEY = 'ebbflow.exam-plan'

function readPlan(): ExamPlan | null {
  try {
    const value = JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null') as ExamPlan | null
    if (
      value &&
      typeof value.name === 'string' &&
      typeof value.date === 'string' &&
      Number.isFinite(examTime(value.date)) &&
      Array.isArray(value.decks) &&
      value.decks.length &&
      value.decks.every((id) => typeof id === 'string')
    )
      return value
  } catch {
    // The planner still works for this visit when storage is unavailable.
  }
  return null
}

export function ExamPage() {
  const { t } = useT()
  const now = useNow()
  const [plan, setPlan] = useState(readPlan)
  const [editing, setEditing] = useState(false)
  const [storageError, setStorageError] = useState(false)
  function save(next: ExamPlan | null) {
    try {
      if (next) localStorage.setItem(PLAN_KEY, JSON.stringify(next))
      else localStorage.removeItem(PLAN_KEY)
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    setPlan(next)
    setEditing(false)
  }
  const title = t('วางแผนสอบ', 'Exam plan')
  return (
    <>
      <Seo
        title={title}
        description={t(
          'จัดแผนเรียนตามวันสอบและประเมินความจำ',
          'Plan daily study and estimate recall on exam day',
        )}
        noindex
      />
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-5 sm:px-10 sm:py-10">
        <Link to="/app" className={ghostButton + ' -mb-3 -ml-3 self-start'}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('สำรับการ์ด', 'Decks')}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-3xl font-bold wrap-anywhere">
            {plan && !editing ? plan.name : title}
          </h1>
          {plan && !editing && (
            <button
              className={secondaryButton}
              type="button"
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-4" aria-hidden="true" />
              {t('แก้ไขแผน', 'Edit plan')}
            </button>
          )}
        </div>
        {storageError && (
          <p role="alert">
            {t(
              'บันทึกการเปลี่ยนแปลงไม่ได้ เมื่อเปิดหน้านี้ใหม่อาจพบแผนเดิม',
              'Changes could not be saved. Reopening this page may restore the previous plan.',
            )}
          </p>
        )}
        {!plan || editing ? (
          <ExamForm
            plan={plan}
            today={localDate(now)}
            save={save}
            cancel={() => setEditing(false)}
          />
        ) : localDate(now) > plan.date ? (
          <p>
            {t(
              'ผ่านวันสอบแล้ว แก้ไขแผนเพื่อเลือกวันสอบใหม่',
              'This exam has passed. Edit the plan to pick a new date.',
            )}
          </p>
        ) : (
          <ExamDashboard plan={plan} now={now} />
        )}
      </section>
    </>
  )
}

function ExamForm({
  plan,
  today,
  save,
  cancel,
}: {
  plan: ExamPlan | null
  today: string
  save: (value: ExamPlan | null) => void
  cancel: () => void
}) {
  const { t } = useT()
  const decks = useLiveQuery(() => listDecks(), [])
  const [name, setName] = useState(plan?.name ?? '')
  const [date, setDate] = useState(plan?.date ?? '')
  const [ids, setIds] = useState(plan?.decks ?? [])
  const selected =
    decks?.filter((deck) => ids.includes(deck.id)).map((deck) => deck.id) ?? []
  return (
    <form
      className={panelClass + ' grid min-w-0 grid-cols-1 gap-5'}
      onSubmit={(event) => {
        event.preventDefault()
        if (
          !selected.length ||
          !name.trim() ||
          date < today ||
          !Number.isFinite(examTime(date))
        )
          return
        save({ name: name.trim(), date, decks: selected })
      }}
    >
      <p className="text-sm text-muted-foreground">
        {t(
          'แบ่งการ์ดใหม่ให้เรียนทันก่อนวันสอบ แผนจะปรับตามที่เรียนจริงและบันทึกไว้ในเบราว์เซอร์นี้',
          'Spread new cards over the days before your exam. The plan adapts to actual reviews and is saved in this browser.',
        )}
      </p>
      <label className={labelClass}>
        {t('ชื่อการสอบ', 'Exam name')}
        <input
          required
          maxLength={100}
          className={fieldClass + ' mt-2'}
          placeholder="JLPT N2"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className={labelClass}>
        {t('วันสอบ', 'Exam date')}
        <input
          type="date"
          required
          min={today}
          max="9999-12-31"
          className={fieldClass + ' mt-2 min-w-0'}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {decks?.length ? (
        <DeckPicker decks={decks} selected={ids} onChange={setIds} />
      ) : (
        decks && (
          <Link className={secondaryButton} to="/app/decks/new">
            {t('สร้างสำรับก่อนวางแผน', 'Create a deck to plan your study')}
          </Link>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <button
          disabled={!name.trim() || !selected.length || !date}
          className={primaryButton}
        >
          {t('บันทึกแผน', 'Save plan')}
        </button>
        {plan && (
          <>
            <button type="button" className={ghostButton} onClick={cancel}>
              {t('ยกเลิก', 'Cancel')}
            </button>
            <button
              type="button"
              className={ghostButton + ' text-destructive'}
              onClick={() => {
                if (
                  window.confirm(
                    t(
                      'ลบแผนสอบนี้และเก็บการ์ดทั้งหมดไว้หรือไม่',
                      'Remove this plan and keep all cards?',
                    ),
                  )
                )
                  save(null)
              }}
            >
              {t('ลบแผน', 'Remove plan')}
            </button>
          </>
        )}
      </div>
    </form>
  )
}

function ExamDashboard({ plan, now }: { plan: ExamPlan; now: number }) {
  const { locale, t } = useT()
  const data = useLiveQuery(() => loadExam(plan, now), [plan, now])
  const exam = examTime(plan.date)
  const days = dayOffset(exam, now, 0)
  const date = new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const shortDate = new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
  })
  if (!data) return <p aria-busy="true">{t('กำลังคำนวณแผน…', 'Calculating plan…')}</p>
  const { total, studied, forecast, remaining, reviews, mean } = data
  const duration = (remaining + reviews) * (mean ?? 15000)
  return (
    <>
      <p className="-mt-2 flex flex-wrap items-center gap-2 text-sm font-medium text-muted-foreground">
        <CalendarDays className="size-4" aria-hidden="true" />
        {date.format(exam)} ·{' '}
        {days === 0
          ? t('สอบวันนี้', 'Exam today')
          : t(`เหลือ ${days} วัน`, `${days} days left`)}
      </p>
      {data.missing && (
        <p role="alert">
          {t(
            'บางสำรับถูกลบไปแล้ว แก้ไขแผนเพื่อเลือกใหม่',
            'Some decks were deleted. Edit the plan to update your selection.',
          )}
        </p>
      )}
      {!total ? (
        <p>
          {t(
            'ยังไม่มีการ์ดที่พร้อมเรียนในสำรับที่เลือก',
            'There are no active cards in these decks.',
          )}
        </p>
      ) : (
        <>
          <div className={panelClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold">
                {t('แผนวันนี้', "Today's plan")}
              </h2>
              <span className="text-sm tabular-nums">
                {t(
                  `เคยเรียนแล้ว ${studied} จาก ${total} ใบ`,
                  `${studied} of ${total} cards studied`,
                )}
              </span>
            </div>
            <progress
              className="mt-3 h-2 w-full accent-primary"
              value={studied}
              max={total}
              aria-label={t('สัดส่วนการ์ดที่เคยเรียน', 'Study coverage')}
            />
            <dl className="mt-4 flex flex-wrap justify-between gap-4 tabular-nums">
              {[
                [t('การ์ดใหม่ที่ยังขาด', 'New cards left'), remaining],
                [t('ทบทวนได้ตอนนี้', 'Reviews ready'), reviews],
                [t('เวลาประมาณ', 'Est. time'), formatDuration(duration, locale)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="text-xl font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              {mean === null
                ? t(
                    'ประเมินที่ 15 วินาทีต่อใบ ยังไม่มีข้อมูลเวลาตอบ',
                    'Using 15 seconds per card until answer times are available.',
                  )
                : t(
                    'คำนวณจากเวลาตอบเฉลี่ยใน 30 วันล่าสุด ไม่รวมการตอบซ้ำ',
                    'Based on your 30-day average answer time, excluding future repeats.',
                  )}
            </p>
          </div>
          <ul className="grid gap-3">
            {data.batches.map(({ deck, pace, counts, ready, waiting }) => (
              <li key={deck.id} className={panelClass}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold wrap-anywhere">
                      {displayDeckName(deck.name)}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t(
                        `ใหม่ ${counts.new} ใบ · ทบทวน ${counts.review + counts.learning} ใบ`,
                        `${counts.new} new · ${counts.review + counts.learning} to review`,
                      )}
                    </p>
                  </div>
                  {ready > 0 ? (
                    <Link
                      className={primaryButton}
                      to={`/app/decks/${deck.id}/review?exam=${plan.date}`}
                    >
                      <Play className="size-4" aria-hidden="true" />
                      {t('เรียนตามแผน', 'Study plan')}
                    </Link>
                  ) : (
                    <span className="text-sm">
                      {waiting
                        ? t(
                            `กลับมาใน ${formatInterval(waiting - now, locale)}`,
                            `Return in ${formatInterval(waiting - now, locale)}`,
                          )
                        : t('ไม่มีคิวตอนนี้', 'No cards ready')}
                    </span>
                  )}
                </div>
                {pace.remaining > counts.new && (
                  <p className="mt-3 text-sm text-state-relearn-ink">
                    {pace.target > pace.limit
                      ? t(
                          `เป้า ${pace.target} ใบต่อวัน เกินเพดาน ${pace.limit} ใบ อาจเรียนไม่ทันสอบ`,
                          `Target of ${pace.target} new cards exceeds the daily limit of ${pace.limit}. You may fall behind.`,
                        )
                      : t(
                          'คิววันนี้มีการ์ดใหม่ไม่พอตามเป้า บางใบอาจถูกพักไว้จนถึงวันถัดไป',
                          'Fewer new cards are available than needed. Some may be buried until tomorrow.',
                        )}{' '}
                    <Link className="underline" to={`/app/decks/${deck.id}/options`}>
                      {t('ตั้งค่าสำรับ', 'Deck options')}
                    </Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
          <section className={panelClass}>
            <h2 className="font-display text-xl font-semibold">
              {t('โอกาสจำได้ในวันสอบ', 'Exam-day recall')}
            </h2>
            {forecast.length ? (
              <>
                <p className="mt-2 text-3xl font-bold tabular-nums">
                  {forecast.at(-1)!.percent}%
                </p>
                <p className="mt-2 mb-4 text-sm text-muted-foreground">
                  {t(
                    'FSRS ประเมินเฉพาะการ์ดที่เคยทบทวน หากไม่ทบทวนเพิ่มจนถึง 09:00 น. วันสอบ หรือเวลาปัจจุบันหากเลยเวลานั้นแล้ว ค่านี้ไม่ใช่คะแนนสอบ',
                    'FSRS estimates recall for previously reviewed cards with no further reviews until 9 am on exam day, or now if later. This is not an exam score.',
                  )}
                </p>
                {forecast.length > 1 && (
                  <ColumnChart
                    label={t('โอกาสจำได้เฉลี่ย', 'Average recall')}
                    rowHeading={t('วัน', 'Date')}
                    unit="%"
                    height={158}
                    series={[
                      {
                        key: 'recall',
                        name: t('จำได้', 'Recall'),
                        color: 'var(--viz-review)',
                      },
                    ]}
                    rows={forecast.map(({ time, percent }, index) => ({
                      label: index === 0 ? t('ตอนนี้', 'Now') : shortDate.format(time),
                      title: date.format(time),
                      values: { recall: percent },
                    }))}
                  />
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {t(
                  'เริ่มทบทวนตามแผนเพื่อดูการคาดการณ์จาก FSRS',
                  'Study a card to see your FSRS forecast.',
                )}
              </p>
            )}
          </section>
        </>
      )}
    </>
  )
}
