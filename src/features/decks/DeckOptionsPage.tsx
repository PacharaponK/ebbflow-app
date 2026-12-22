import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { UnsavedNavigationGuard } from '@/components/UnsavedChanges'
import { Seo } from '@/components/Seo'
import { DEFAULT_CONFIG_ID } from '@/db/db'
import {
  type DeckOptions,
  getDeck,
  readDeckConfig,
  resetDeckOptions,
  saveDeckOptions,
} from '@/db/repositories'
import type { Deck, DeckConfig } from '@/db/types'
import {
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { displayDeckName } from '@/lib/deck-tree'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { formatSteps, parseSteps } from '@/scheduler/steps'
import { OptimizeSection } from './OptimizeSection'

async function loadDeckOptions(
  deckId: string,
): Promise<{ deck: Deck; config: DeckConfig } | null> {
  const deck = await getDeck(deckId)
  if (!deck) return null
  return { deck, config: await readDeckConfig(deck.configId) }
}

/** A deck's study settings: daily limits, how well to remember, and learning steps. */
export function DeckOptionsPage() {
  const { t } = useT()
  const { deckId = '' } = useParams()
  const data = useLiveQuery(() => loadDeckOptions(deckId), [deckId])
  const deck = data?.deck

  return (
    <>
      <Seo
        title={
          deck
            ? `${displayDeckName(deck.name)} · ${t('ตั้งค่า', 'Options')}`
            : t('ตั้งค่าสำรับ', 'Deck options')
        }
        description={t(
          'ตั้งค่าการทบทวนของสำรับ Ebbflow',
          'Configure Ebbflow deck study options',
        )}
        noindex
      />
      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link
          to={deck ? `/app/decks/${deck.id}` : '/app'}
          className={`${ghostButton} -ml-3 self-start`}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {deck ? displayDeckName(deck.name) : t('สำรับการ์ด', 'Decks')}
        </Link>

        {data === undefined ? (
          <div
            aria-busy="true"
            className="mt-6 h-96 animate-pulse rounded-[24px] bg-muted"
          >
            <span className="sr-only">{t('กำลังโหลด…', 'Loading…')}</span>
          </div>
        ) : data === null ? (
          <div className={`${panelClass} mt-6`}>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {t('ไม่พบสำรับนี้', 'Deck not found')}
            </h1>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              {t('กลับไปที่สำรับการ์ด', 'Back to decks')}
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mt-4 font-display text-4xl leading-[1.16] font-bold tracking-tight sm:text-5xl">
              {t('ตั้งค่าสำรับ', 'Deck options')}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {data.config.id === DEFAULT_CONFIG_ID
                ? t(
                    'สำรับนี้ใช้ค่าเริ่มต้น การเปลี่ยนที่นี่จะมีผลกับสำรับนี้เท่านั้น',
                    'This deck uses the default settings. Changes made here apply only to this deck.',
                  )
                : t('สำรับนี้มีการตั้งค่าของตัวเอง', 'This deck has its own custom settings.')}
            </p>
            <OptionsForm
              key={`${data.config.id}:${data.config.updatedAt}`}
              deck={data.deck}
              config={data.config}
            />
            <details className="mt-6">
              <summary className="cursor-pointer py-2 font-semibold">
                {t(
                  'ขั้นสูง · ปรับ FSRS และจัดตารางใหม่',
                  'Advanced · Train FSRS and reschedule',
                )}
              </summary>
              <OptimizeSection deck={data.deck} config={data.config} />
            </details>
          </>
        )}
      </section>
    </>
  )
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint: ReactNode
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {hint}
      </p>
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

type FieldName =
  'newPerDay' | 'reviewsPerDay' | 'learningSteps' | 'relearningSteps' | 'maximumInterval'

function OptionsForm({ deck, config }: { deck: Deck; config: DeckConfig }) {
  const { t } = useT()
  const ids = {
    newPerDay: useId(),
    reviewsPerDay: useId(),
    shuffleReviews: useId(),
    shuffleNew: useId(),
    retention: useId(),
    learningSteps: useId(),
    relearningSteps: useId(),
    maximumInterval: useId(),
    skipSteps: useId(),
  }
  const stepsRef = useRef<HTMLDetailsElement>(null)
  const [newPerDay, setNewPerDay] = useState(String(config.newPerDay))
  const [reviewsPerDay, setReviewsPerDay] = useState(String(config.reviewsPerDay))
  const [shuffleReviews, setShuffleReviews] = useState(
    config.reviewCardOrder === 'random',
  )
  const [shuffleNew, setShuffleNew] = useState(config.newCardOrder === 'random')
  const [retention, setRetention] = useState(Math.round(config.desiredRetention * 100))
  const [learningSteps, setLearningSteps] = useState(formatSteps(config.learningSteps))
  const [relearningSteps, setRelearningSteps] = useState(
    formatSteps(config.relearningSteps),
  )
  const [maximumInterval, setMaximumInterval] = useState(String(config.maximumInterval))
  const [autoplayAudio, setAutoplayAudio] = useState(config.autoplayAudio !== false)
  const [skipSteps, setSkipSteps] = useState(config.allowModelOverride)
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isDirty =
    newPerDay !== String(config.newPerDay) ||
    reviewsPerDay !== String(config.reviewsPerDay) ||
    shuffleReviews !== (config.reviewCardOrder === 'random') ||
    shuffleNew !== (config.newCardOrder === 'random') ||
    retention !== Math.round(config.desiredRetention * 100) ||
    learningSteps !== formatSteps(config.learningSteps) ||
    relearningSteps !== formatSteps(config.relearningSteps) ||
    maximumInterval !== String(config.maximumInterval) ||
    autoplayAudio !== (config.autoplayAudio !== false) ||
    skipSteps !== config.allowModelOverride

  function readForm(): DeckOptions | null {
    const next: Partial<Record<FieldName, string>> = {}
    const whole = (
      value: string,
      min: number,
      max: number,
      name: FieldName,
      msg: string,
    ) => {
      const n = Number(value)
      if (value.trim() === '' || !Number.isInteger(n) || n < min || n > max)
        next[name] = msg
      return n
    }
    const options = {
      newPerDay: whole(
        newPerDay,
        0,
        9999,
        'newPerDay',
        t('ใส่จำนวนเต็ม 0–9999', 'Enter a whole number from 0 to 9999'),
      ),
      reviewsPerDay: whole(
        reviewsPerDay,
        0,
        99_999,
        'reviewsPerDay',
        t('ใส่จำนวนเต็ม 0–99999', 'Enter a whole number from 0 to 99999'),
      ),
      maximumInterval: whole(
        maximumInterval,
        1,
        36_500,
        'maximumInterval',
        t('ใส่จำนวนวัน 1–36500', 'Enter a number of days from 1 to 36500'),
      ),
      desiredRetention: retention / 100,
      learningSteps: parseSteps(learningSteps),
      relearningSteps: parseSteps(relearningSteps),
      autoplayAudio,
      allowModelOverride: skipSteps,
      reviewCardOrder: shuffleReviews ? ('random' as const) : ('due' as const),
      newCardOrder: shuffleNew ? ('random' as const) : ('sequential' as const),
    }
    const stepsError = t(
      'ใช้ตัวเลขตามด้วย m, h หรือ d คั่นด้วยช่องว่าง เช่น 1m 10m',
      'Use numbers followed by m, h, or d separated by spaces, e.g. 1m 10m',
    )
    if (!options.learningSteps) next.learningSteps = stepsError
    if (!options.relearningSteps) next.relearningSteps = stepsError
    if ((next.learningSteps || next.relearningSteps) && stepsRef.current)
      stepsRef.current.open = true
    setErrors(next)
    if (Object.keys(next).length > 0) return null
    return {
      ...options,
      learningSteps: options.learningSteps ?? [],
      relearningSteps: options.relearningSteps ?? [],
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setFormError(null)
    const options = readForm()
    if (!options) return
    setSaving(true)
    try {
      await saveDeckOptions(deck.id, options)
      toast.success(t('บันทึกการตั้งค่าแล้ว', 'Settings saved'))
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t('บันทึกไม่สำเร็จ ลองอีกครั้ง', 'Could not save settings. Please try again.'),
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    if (saving) return
    setSaving(true)
    try {
      await resetDeckOptions(deck.id)
      toast.success(t('คืนค่าเริ่มต้นแล้ว', 'Reset to default settings'))
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t('คืนค่าไม่สำเร็จ ลองอีกครั้ง', 'Could not reset settings. Please try again.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const describedBy = (name: string, field?: FieldName) =>
    [`${name}-hint`, field && errors[field] ? `${name}-error` : '']
      .filter(Boolean)
      .join(' ')
  const invalid = (field: FieldName) => (errors[field] ? true : undefined)

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={t('ตั้งค่าสำรับ', 'Deck options')}
      noValidate
      className={`${panelClass} mt-8 flex flex-col gap-8`}
    >
      <UnsavedNavigationGuard isDirty={isDirty} />
      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-display text-xl font-bold tracking-tight">
          {t('จำนวนต่อวัน', 'Daily limits')}
        </legend>
        <Field
          id={ids.newPerDay}
          label={t('การ์ดใหม่ต่อวัน', 'New cards per day')}
          hint={t(
            'จำนวนการ์ดที่ยังไม่เคยเรียนที่จะแสดงในแต่ละวัน',
            'Maximum number of unseen cards introduced each day.',
          )}
          error={errors.newPerDay}
        >
          <input
            id={ids.newPerDay}
            type="number"
            inputMode="numeric"
            min={0}
            max={9999}
            className={cn(fieldClass, 'max-w-40')}
            value={newPerDay}
            onChange={(e) => setNewPerDay(e.target.value)}
            aria-describedby={describedBy(ids.newPerDay, 'newPerDay')}
            aria-invalid={invalid('newPerDay')}
          />
        </Field>
        <Field
          id={ids.reviewsPerDay}
          label={t('ทบทวนสูงสุดต่อวัน', 'Maximum reviews per day')}
          hint={t(
            'การ์ดที่ถึงกำหนดเกินจำนวนนี้จะเลื่อนไปวันถัดไป',
            'Due cards beyond this limit carry over to the next day.',
          )}
          error={errors.reviewsPerDay}
        >
          <input
            id={ids.reviewsPerDay}
            type="number"
            inputMode="numeric"
            min={0}
            max={99_999}
            className={cn(fieldClass, 'max-w-40')}
            value={reviewsPerDay}
            onChange={(e) => setReviewsPerDay(e.target.value)}
            aria-describedby={describedBy(ids.reviewsPerDay, 'reviewsPerDay')}
            aria-invalid={invalid('reviewsPerDay')}
          />
        </Field>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-display text-xl font-bold tracking-tight">
          {t('ลำดับการ์ด', 'Card order')}
        </legend>
        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={shuffleReviews}
              onChange={(e) => setShuffleReviews(e.target.checked)}
              className="mt-px"
              aria-describedby={`${ids.shuffleReviews}-hint`}
            />
            {t('สุ่มลำดับการ์ดทบทวน', 'Shuffle review cards')}
          </label>
          <p
            id={`${ids.shuffleReviews}-hint`}
            className="pl-7 text-sm text-muted-foreground"
          >
            {t(
              'สุ่มลำดับการ์ดที่ถึงกำหนดทบทวนในแต่ละวันเพื่อลดการจำตามลำดับเดิม และนิ่งตลอดวันนั้น การ์ดที่เพิ่งกด "อีกครั้ง" จะยังมาก่อนตามจังหวะ FSRS',
              'Randomize due review cards each day (stable throughout the day) to avoid position cues. Due learning and relearning cards still come first to preserve FSRS timing.',
            )}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={shuffleNew}
              onChange={(e) => setShuffleNew(e.target.checked)}
              className="mt-px"
              aria-describedby={`${ids.shuffleNew}-hint`}
            />
            {t('สุ่มลำดับการ์ดใหม่', 'Shuffle new cards')}
          </label>
          <p id={`${ids.shuffleNew}-hint`} className="pl-7 text-sm text-muted-foreground">
            {t(
              'สุ่มเลือกการ์ดที่ยังไม่เคยเรียนจากทั้งสำรับ เหมาะกับสำรับคำศัพท์หรือคลังข้อสอบขนาดใหญ่ (ปิดไว้สำหรับสำรับที่เรียงตามบทเรียน)',
              'Pick unseen cards in random order across the deck. Helpful for large vocabulary or question banks; keep off for lesson-ordered decks.',
            )}
          </p>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-display text-xl font-bold tracking-tight">
          {t('การจำ', 'Retention')}
        </legend>
        <Field
          id={ids.retention}
          label={t(`เป้าหมายการจำ: ${retention}%`, `Desired retention: ${retention}%`)}
          hint={t(
            'โอกาสที่คุณจะยังจำการ์ดได้เมื่อถึงวันทบทวน ยิ่งสูงยิ่งจำแม่น แต่ต้องทบทวนบ่อยขึ้น ค่าแนะนำคือ 90%',
            'Target recall probability when a card comes due. Higher values mean stronger retention but more daily reviews. 90% is recommended.',
          )}
        >
          <input
            id={ids.retention}
            type="range"
            min={70}
            max={97}
            step={1}
            className="w-full accent-primary"
            value={retention}
            onChange={(e) => setRetention(Number(e.target.value))}
            aria-valuetext={`${retention}%`}
            aria-describedby={describedBy(ids.retention)}
          />
        </Field>
        <Field
          id={ids.maximumInterval}
          label={t('ระยะห่างสูงสุด (วัน)', 'Maximum interval (days)')}
          hint={t(
            'การ์ดจะกลับมาให้ทบทวนอย่างน้อยหนึ่งครั้งในช่วงนี้ แม้จะจำได้ดีแค่ไหนก็ตาม',
            'Longest allowed gap between reviews, no matter how well you know a card.',
          )}
          error={errors.maximumInterval}
        >
          <input
            id={ids.maximumInterval}
            type="number"
            inputMode="numeric"
            min={1}
            max={36_500}
            className={cn(fieldClass, 'max-w-40')}
            value={maximumInterval}
            onChange={(e) => setMaximumInterval(e.target.value)}
            aria-describedby={describedBy(ids.maximumInterval, 'maximumInterval')}
            aria-invalid={invalid('maximumInterval')}
          />
        </Field>
      </fieldset>

      <details ref={stepsRef}>
        <summary className="cursor-pointer py-2 font-semibold">
          {t('ขั้นตอนการเรียนขั้นสูง', 'Advanced learning steps')}
        </summary>
        <div className="mt-4 flex flex-col gap-5">
          <Field
            id={ids.learningSteps}
            label={t('ขั้นตอนเมื่อเรียนการ์ดใหม่', 'Learning steps')}
            hint={t(
              'เวลาก่อนที่การ์ดใหม่จะกลับมาอีกครั้งระหว่างเรียน m = นาที, h = ชั่วโมง, d = วัน เว้นว่างได้',
              'Delays before a new card appears again while learning (m = minutes, h = hours, d = days). Can be left empty.',
            )}
            error={errors.learningSteps}
          >
            <input
              id={ids.learningSteps}
              className={cn(fieldClass, 'max-w-72 font-mono')}
              value={learningSteps}
              onChange={(e) => setLearningSteps(e.target.value)}
              placeholder="1m 10m"
              autoComplete="off"
              spellCheck={false}
              aria-describedby={describedBy(ids.learningSteps, 'learningSteps')}
              aria-invalid={invalid('learningSteps')}
            />
          </Field>
          <Field
            id={ids.relearningSteps}
            label={t('ขั้นตอนเมื่อลืม', 'Relearning steps')}
            hint={t(
              'เมื่อกด "อีกครั้ง" กับการ์ดที่เคยจำได้ การ์ดจะกลับมาตามเวลาเหล่านี้ก่อนกลับไปทบทวนตามปกติ',
              'When you rate a review card "Again", it goes through these steps before returning to regular reviews.',
            )}
            error={errors.relearningSteps}
          >
            <input
              id={ids.relearningSteps}
              className={cn(fieldClass, 'max-w-72 font-mono')}
              value={relearningSteps}
              onChange={(e) => setRelearningSteps(e.target.value)}
              placeholder="10m"
              autoComplete="off"
              spellCheck={false}
              aria-describedby={describedBy(ids.relearningSteps, 'relearningSteps')}
              aria-invalid={invalid('relearningSteps')}
            />
          </Field>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-start gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={skipSteps}
                onChange={(e) => setSkipSteps(e.target.checked)}
                className="mt-px"
                aria-describedby={`${ids.skipSteps}-hint`}
              />
              {t(
                'ให้ FSRS ข้ามขั้นตอนที่เหลือได้ เมื่อคาดว่าคุณจำได้นานพอแล้ว',
                'Let FSRS skip remaining steps when it predicts a longer interval',
              )}
            </label>
            <p
              id={`${ids.skipSteps}-hint`}
              className="pl-7 text-sm text-muted-foreground"
            >
              {t(
                'เปิดไว้: ถ้าตอบ "ดี" หรือ "ง่าย" แล้ว FSRS คาดว่าคุณจะจำได้นานกว่าขั้นตอนถัดไป การ์ดจะไปทบทวนตามวันเลย ปิดไว้: การ์ดจะผ่านทุกขั้นตอนก่อนเสมอ',
                'On: if "Good" or "Easy" predicts a longer interval than the next step, the card graduates directly. Off: cards always pass through every step.',
              )}
            </p>
          </div>
        </div>
      </details>

      <label className="flex items-center gap-2.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={autoplayAudio}
          onChange={(e) => setAutoplayAudio(e.target.checked)}
          className="shrink-0"
        />
        {t('เล่นเสียงอัตโนมัติเมื่อทบทวน', 'Autoplay audio during review')}
      </label>
      {formError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {formError}
        </p>
      )}

      <div
        className={cn(
          'flex flex-wrap items-center gap-3 border-t border-border py-3',
          isDirty && 'sticky bottom-0 z-10 bg-card',
        )}
      >
        <button type="submit" className={primaryButton} disabled={saving}>
          {t('บันทึก', 'Save')}
        </button>
        <Link to={`/app/decks/${deck.id}`} className={secondaryButton}>
          {t('กลับไปที่สำรับ', 'Back to deck')}
        </Link>
        <span className="flex-1" />
        {config.id !== DEFAULT_CONFIG_ID && (
          <button
            type="button"
            className={ghostButton}
            disabled={saving}
            onClick={() => void handleReset()}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {t('คืนค่าเริ่มต้น', 'Reset defaults')}
          </button>
        )}
      </div>
      <p className="-mt-4 text-xs text-ink-faint">
        {t(
          `ค่าเริ่มต้น: การ์ดใหม่ ${DEFAULT_DECK_CONFIG.newPerDay} ใบ · ทบทวน ${DEFAULT_DECK_CONFIG.reviewsPerDay} ใบ · เป้าหมาย ${Math.round(DEFAULT_DECK_CONFIG.desiredRetention * 100)}% · ขั้นตอน ${formatSteps(DEFAULT_DECK_CONFIG.learningSteps)} / ${formatSteps(DEFAULT_DECK_CONFIG.relearningSteps)} · ข้ามขั้นตอนได้ ${DEFAULT_DECK_CONFIG.allowModelOverride ? 'เปิด' : 'ปิด'}`,
          `Defaults: ${DEFAULT_DECK_CONFIG.newPerDay} new · ${DEFAULT_DECK_CONFIG.reviewsPerDay} reviews · ${Math.round(DEFAULT_DECK_CONFIG.desiredRetention * 100)}% retention · steps ${formatSteps(DEFAULT_DECK_CONFIG.learningSteps)} / ${formatSteps(DEFAULT_DECK_CONFIG.relearningSteps)} · skip steps ${DEFAULT_DECK_CONFIG.allowModelOverride ? 'on' : 'off'}`,
        )}
      </p>
    </form>
  )
}
