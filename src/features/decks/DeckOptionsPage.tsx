import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { Link, useParams } from 'react-router'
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
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { DEFAULT_DECK_CONFIG } from '@/scheduler/defaults'
import { formatSteps, parseSteps } from '@/scheduler/steps'
import { displayDeckName } from '@/lib/deck-tree'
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
  const { deckId = '' } = useParams()
  const data = useLiveQuery(() => loadDeckOptions(deckId), [deckId])
  const deck = data?.deck

  return (
    <>
      <Seo
        title={deck ? `${displayDeckName(deck.name)} · ตั้งค่า` : 'ตั้งค่าสำรับ'}
        description="ตั้งค่าการทบทวนของสำรับ Ebbflow"
        noindex
      />
      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link
          to={deck ? `/app/decks/${deck.id}` : '/app'}
          className={`${ghostButton} -ml-3 self-start`}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {deck ? displayDeckName(deck.name) : 'สำรับการ์ด'}
        </Link>

        {data === undefined ? (
          <div
            aria-busy="true"
            className="mt-6 h-96 animate-pulse rounded-[24px] bg-muted"
          >
            <span className="sr-only">กำลังโหลด…</span>
          </div>
        ) : data === null ? (
          <div className={`${panelClass} mt-6`}>
            <h1 className="font-display text-3xl font-bold tracking-tight">ไม่พบสำรับนี้</h1>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              กลับไปที่สำรับการ์ด
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mt-4 font-display text-4xl leading-[1.16] font-bold tracking-tight sm:text-5xl">
              ตั้งค่าสำรับ
            </h1>
            <p className="mt-2 text-muted-foreground">
              {data.config.id === DEFAULT_CONFIG_ID
                ? 'สำรับนี้ใช้ค่าเริ่มต้น การเปลี่ยนที่นี่จะมีผลกับสำรับนี้เท่านั้น'
                : 'สำรับนี้มีการตั้งค่าของตัวเอง'}
            </p>
            <OptionsForm
              key={`${data.config.id}:${data.config.updatedAt}`}
              deck={data.deck}
              config={data.config}
            />
            <OptimizeSection deck={data.deck} config={data.config} />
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
  const ids = {
    newPerDay: useId(),
    reviewsPerDay: useId(),
    retention: useId(),
    learningSteps: useId(),
    relearningSteps: useId(),
    maximumInterval: useId(),
    skipSteps: useId(),
  }
  const [newPerDay, setNewPerDay] = useState(String(config.newPerDay))
  const [reviewsPerDay, setReviewsPerDay] = useState(String(config.reviewsPerDay))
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
      newPerDay: whole(newPerDay, 0, 9999, 'newPerDay', 'ใส่จำนวนเต็ม 0–9999'),
      reviewsPerDay: whole(
        reviewsPerDay,
        0,
        99_999,
        'reviewsPerDay',
        'ใส่จำนวนเต็ม 0–99999',
      ),
      maximumInterval: whole(
        maximumInterval,
        1,
        36_500,
        'maximumInterval',
        'ใส่จำนวนวัน 1–36500',
      ),
      desiredRetention: retention / 100,
      learningSteps: parseSteps(learningSteps),
      relearningSteps: parseSteps(relearningSteps),
      autoplayAudio,
      allowModelOverride: skipSteps,
    }
    const stepsError = 'ใช้ตัวเลขตามด้วย m, h หรือ d คั่นด้วยช่องว่าง เช่น 1m 10m'
    if (!options.learningSteps) next.learningSteps = stepsError
    if (!options.relearningSteps) next.relearningSteps = stepsError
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
      toast.success('บันทึกการตั้งค่าแล้ว')
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ ลองอีกครั้ง')
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    if (saving) return
    setSaving(true)
    try {
      await resetDeckOptions(deck.id)
      toast.success('คืนค่าเริ่มต้นแล้ว')
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'คืนค่าไม่สำเร็จ ลองอีกครั้ง')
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
      aria-label="ตั้งค่าสำรับ"
      noValidate
      className={`${panelClass} mt-8 flex flex-col gap-8`}
    >
      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-display text-xl font-bold tracking-tight">
          จำนวนต่อวัน
        </legend>
        <Field
          id={ids.newPerDay}
          label="การ์ดใหม่ต่อวัน"
          hint="จำนวนการ์ดที่ยังไม่เคยเรียนที่จะแสดงในแต่ละวัน"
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
          label="ทบทวนสูงสุดต่อวัน"
          hint="การ์ดที่ถึงกำหนดเกินจำนวนนี้จะเลื่อนไปวันถัดไป"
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
          การจำ
        </legend>
        <Field
          id={ids.retention}
          label={`เป้าหมายการจำ: ${retention}%`}
          hint="โอกาสที่คุณจะยังจำการ์ดได้เมื่อถึงวันทบทวน ยิ่งสูงยิ่งจำแม่น แต่ต้องทบทวนบ่อยขึ้น ค่าแนะนำคือ 90%"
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
          label="ระยะห่างสูงสุด (วัน)"
          hint="การ์ดจะกลับมาให้ทบทวนอย่างน้อยหนึ่งครั้งในช่วงนี้ แม้จะจำได้ดีแค่ไหนก็ตาม"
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

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-display text-xl font-bold tracking-tight">
          ขั้นตอนการเรียน
        </legend>
        <Field
          id={ids.learningSteps}
          label="ขั้นตอนเมื่อเรียนการ์ดใหม่"
          hint="เวลาก่อนที่การ์ดใหม่จะกลับมาอีกครั้งระหว่างเรียน m = นาที, h = ชั่วโมง, d = วัน เว้นว่างได้"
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
          label="ขั้นตอนเมื่อลืม"
          hint={'เมื่อกด "อีกครั้ง" กับการ์ดที่เคยจำได้ การ์ดจะกลับมาตามเวลาเหล่านี้ก่อนกลับไปทบทวนตามปกติ'}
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
              className="mt-0.5 size-4 shrink-0 accent-primary"
              aria-describedby={`${ids.skipSteps}-hint`}
            />
            ให้ FSRS ข้ามขั้นตอนที่เหลือได้ เมื่อคาดว่าคุณจำได้นานพอแล้ว
          </label>
          <p
            id={`${ids.skipSteps}-hint`}
            className="pl-6.5 text-sm text-muted-foreground"
          >
            เปิดไว้: ถ้าตอบ &quot;ดี&quot; หรือ &quot;ง่าย&quot; แล้ว FSRS
            คาดว่าคุณจะจำได้นานกว่าขั้นตอนถัดไป การ์ดจะไปทบทวนตามวันเลย ปิดไว้:
            การ์ดจะผ่านทุกขั้นตอนก่อนเสมอ
          </p>
        </div>
      </fieldset>

      <label className="flex items-center gap-2.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={autoplayAudio}
          onChange={(e) => setAutoplayAudio(e.target.checked)}
          className="size-4 accent-primary"
        />
        เล่นเสียงอัตโนมัติเมื่อทบทวน
      </label>
      {formError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <button type="submit" className={primaryButton} disabled={saving}>
          บันทึก
        </button>
        <Link to={`/app/decks/${deck.id}`} className={secondaryButton}>
          กลับไปที่สำรับ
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
            คืนค่าเริ่มต้น
          </button>
        )}
      </div>
      <p className="-mt-4 text-xs text-ink-faint">
        ค่าเริ่มต้น: การ์ดใหม่ {DEFAULT_DECK_CONFIG.newPerDay} ใบ · ทบทวน{' '}
        {DEFAULT_DECK_CONFIG.reviewsPerDay} ใบ · เป้าหมาย{' '}
        {Math.round(DEFAULT_DECK_CONFIG.desiredRetention * 100)}% · ขั้นตอน{' '}
        {formatSteps(DEFAULT_DECK_CONFIG.learningSteps)} /{' '}
        {formatSteps(DEFAULT_DECK_CONFIG.relearningSteps)} · ข้ามขั้นตอนได้{' '}
        {DEFAULT_DECK_CONFIG.allowModelOverride ? 'เปิด' : 'ปิด'}
      </p>
    </form>
  )
}
