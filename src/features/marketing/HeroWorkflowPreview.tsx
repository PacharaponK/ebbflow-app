import { Check, Pause, Play, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface WorkflowStep {
  id: string
  pillLabel: string
  title: string
  caption: string
  accentBg: string
  accentText: string
}

const FIRST_WORKFLOW_STEP: WorkflowStep = {
  id: 'deck',
  pillLabel: '1 สำรับ',
  title: 'เลือกหรือสร้างสำรับ',
  caption: 'เริ่มทันทีจากสำรับพร้อมใช้ หรือสร้างสำรับของคุณเอง',
  accentBg: 'bg-[#A78BFA]/20',
  accentText: 'text-[#5B35B8]',
}

const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  FIRST_WORKFLOW_STEP,
  {
    id: 'add',
    pillLabel: '2 เพิ่มการ์ด',
    title: 'เพิ่มการ์ดใหม่',
    caption: 'บันทึกด้านหน้า-ด้านหลัง หรือเลือกแบบไป-กลับ 2 การ์ด',
    accentBg: 'bg-[#F06CA8]/20',
    accentText: 'text-[#9D225C]',
  },
  {
    id: 'review',
    pillLabel: '3 ทบทวน',
    title: 'ทบทวนและเฉลย',
    caption: 'ซ่อนแถบข้างให้โฟกัสการ์ด กด Space เพื่อเปิดคำตอบทันที',
    accentBg: 'bg-[#3E63DD]/15',
    accentText: 'text-[#2241A8]',
  },
  {
    id: 'fsrs',
    pillLabel: '4 FSRS-6',
    title: 'จัดตารางด้วย FSRS-6',
    caption: 'เลือกคะแนนความจำแล้วคำนวณวันทบทวนรอบถัดไปอัตโนมัติ',
    accentBg: 'bg-[#35C98E]/20',
    accentText: 'text-state-review-ink',
  },
] as const

const STEP_INTERVAL_MS = 2800

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
}

/**
 * Looping 4-step workflow preview demonstrating Ebbflow's spaced-repetition flow.
 */
export function HeroWorkflowPreview() {
  const [stepIndex, setStepIndex] = useState(0)
  const [paused, setPaused] = useState(prefersReducedMotion)

  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % WORKFLOW_STEPS.length)
    }, STEP_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [paused])

  const activeStep = WORKFLOW_STEPS[stepIndex] ?? FIRST_WORKFLOW_STEP

  return (
    <div
      className="animate-section-in card-tactile overflow-hidden rounded-[24px] border border-border-strong bg-[#FFFDF9]"
      aria-label="ตัวอย่างขั้นตอนการใช้งาน Ebbflow"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-[#FAF1E6]/70 px-5 py-3">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground">
          ตัวอย่างการทำงาน
        </span>

        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-label={paused ? 'เล่นอัตโนมัติ' : 'หยุดการเล่นอัตโนมัติ'}
          className="inline-flex items-center gap-1.5 rounded-full border border-border-strong/80 bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {paused ? (
            <>
              <Play className="size-3" aria-hidden="true" />
              <span className="hidden sm:inline">เล่นต่อ</span>
            </>
          ) : (
            <>
              <Pause className="size-3" aria-hidden="true" />
              <span className="hidden sm:inline">หยุดชั่วคราว</span>
            </>
          )}
        </button>
      </div>

      <div className="min-h-[260px] p-5 sm:min-h-[274px] sm:p-6">
        <div
          key={activeStep.id}
          className="animate-section-in flex h-full flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                activeStep.accentBg,
                activeStep.accentText,
              )}
            >
              {activeStep.title}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {stepIndex + 1} / {WORKFLOW_STEPS.length}
            </span>
          </div>

          {stepIndex === 0 && <StepDeckSelection />}
          {stepIndex === 1 && <StepAddCard />}
          {stepIndex === 2 && <StepReviewCard />}
          {stepIndex === 3 && <StepFsrsSchedule />}

          <p className="mt-auto text-xs leading-relaxed text-muted-foreground">
            {activeStep.caption}
          </p>
        </div>
      </div>

      <div className="border-t border-border bg-card px-4 py-3 sm:px-5">
        <fieldset
          className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4"
          aria-label="เลือกขั้นตอนตัวอย่าง"
        >
          {WORKFLOW_STEPS.map((step, index) => {
            const active = index === stepIndex
            return (
              <button
                key={step.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStepIndex(index)}
                className={cn(
                  'rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-[#FAF7F2] text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                {step.pillLabel}
              </button>
            )
          })}
        </fieldset>
      </div>
    </div>
  )
}

function StepDeckSelection() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border-2 border-kage-blue bg-card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#F06CA8]/18 px-2 py-0.5 text-[11px] font-semibold text-[#9D225C]">
            ภาษา
          </span>
          <span className="rounded-full bg-[#35C98E]/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-state-review-ink">
            +10 การ์ด
          </span>
        </div>
        <p className="mt-2.5 font-display text-base font-bold text-foreground">
          คำศัพท์ญี่ปุ่น N5
        </p>
        <p className="mt-1 text-xs text-muted-foreground">สำรับพร้อมใช้ · กดเพิ่มได้ทันที</p>
      </div>

      <div className="rounded-2xl border border-border-strong bg-card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#A78BFA]/20 px-2 py-0.5 text-[11px] font-semibold text-[#5B35B8]">
            การแพทย์
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">10 การ์ด</span>
        </div>
        <p className="mt-2.5 font-display text-base font-bold text-foreground">
          ศัพท์การแพทย์
        </p>
        <p className="mt-1 text-xs text-muted-foreground">กายวิภาคและระบบประสาท</p>
      </div>
    </div>
  )
}

function StepAddCard() {
  return (
    <div className="rounded-2xl border border-border-strong bg-card p-4">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-[#FAF7F2] px-3 py-2">
          <p className="text-[11px] font-semibold text-muted-foreground">ด้านหน้า</p>
          <p className="mt-1 font-serif text-base font-semibold text-foreground">
            記憶 (きおく)
          </p>
        </div>
        <div className="rounded-xl border border-border bg-[#FAF7F2] px-3 py-2">
          <p className="text-[11px] font-semibold text-muted-foreground">ด้านหลัง</p>
          <p className="mt-1 text-sm font-medium text-foreground">ความทรงจำ, การจดจำ</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#35C98E]/20 px-3 py-1 text-xs font-semibold text-state-review-ink">
          <Check className="size-3.5" aria-hidden="true" />
          เพิ่มแล้ว 2 การ์ด
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
          <Plus className="size-3" aria-hidden="true" />
          ไป-กลับ
        </span>
      </div>
    </div>
  )
}

function StepReviewCard() {
  return (
    <div className="paper-ruled rounded-2xl border border-border-strong bg-card px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-muted-foreground">คำถาม</span>
        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[#FAF7F2] px-2 py-0.5 font-mono text-[11px] text-foreground">
          Space · เฉลยแล้ว
        </span>
      </div>
      <p className="mt-2 font-serif text-xl font-bold text-foreground">記憶 (きおく)</p>
      <div className="mt-3 rounded-xl border border-border bg-[#FAF7F2] px-3.5 py-2.5">
        <p className="text-[11px] font-semibold text-muted-foreground">คำตอบ</p>
        <p className="mt-0.5 text-sm font-medium text-foreground">ความทรงจำ, การจดจำ</p>
      </div>
    </div>
  )
}

function StepFsrsSchedule() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border-strong bg-card p-4">
      <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-xs">
        <span className="rounded-xl border border-border bg-[#FAF7F2] px-2 py-2 text-muted-foreground">
          อีกครั้ง
          <span className="mt-0.5 block text-[10px]">10น.</span>
        </span>
        <span className="rounded-xl border border-border bg-[#FAF7F2] px-2 py-2 text-muted-foreground">
          ยาก
          <span className="mt-0.5 block text-[10px]">3ว.</span>
        </span>
        <span className="rounded-xl border-2 border-[#2FA96B] bg-[#35C98E]/18 px-2 py-2 font-bold text-state-review-ink">
          ดี (3)
          <span className="mt-0.5 block text-[10px]">6 วัน</span>
        </span>
        <span className="rounded-xl border border-border bg-[#FAF7F2] px-2 py-2 text-muted-foreground">
          ง่าย
          <span className="mt-0.5 block text-[10px]">12ว.</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-[#FAF7F2] px-3.5 py-2 font-mono text-xs">
        <span className="font-semibold text-foreground">S 1.0d → 6.2d</span>
        <span className="rounded-full bg-[#35C98E]/20 px-2.5 py-0.5 font-semibold text-state-review-ink">
          R 90%
        </span>
      </div>
    </div>
  )
}
