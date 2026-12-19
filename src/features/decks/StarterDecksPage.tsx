import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, Play, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Seo } from '@/components/Seo'
import { listDecks } from '@/db/repositories'
import { ghostButton, primaryButton, secondaryButton } from '@/features/app-shell/styles'
import { requestPersistentStorage } from '@/lib/backup'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import {
  countStarterCards,
  installStarterDeck,
  STARTER_DECK_CATEGORIES,
  STARTER_DECKS,
  type StarterDeckCategory,
  type StarterDeckTemplate,
} from './starter-decks'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

/** Ready-made decks the user can add with one click. */
export function StarterDecksPage() {
  const navigate = useNavigate()
  const decks = useLiveQuery(() => listDecks(), [])
  const [category, setCategory] = useState<'ทั้งหมด' | StarterDeckCategory>('ทั้งหมด')
  const [installingId, setInstallingId] = useState<string | null>(null)
  const installingRef = useRef(false)

  const existingDeckNames = new Set((decks ?? []).map((deck) => deck.name.trim()))
  const visibleTemplates =
    category === 'ทั้งหมด'
      ? STARTER_DECKS
      : STARTER_DECKS.filter((template) => template.category === category)

  async function handleInstall(template: StarterDeckTemplate) {
    if (installingRef.current) return
    installingRef.current = true
    setInstallingId(template.id)
    try {
      const { deck, cardCount } = await installStarterDeck(template)
      void requestPersistentStorage()
      if (template.id === 'tutorial') {
        void navigate(`/app/decks/${deck.id}/review`)
        toast.success(`เพิ่มสำรับ "${deck.name}" แล้ว`, `เริ่มทบทวนได้เลย ${cardCount} การ์ด`)
      } else {
        toast.success(`เพิ่มสำรับ "${deck.name}" แล้ว`, `พร้อมใช้งาน ${cardCount} การ์ด`, {
          action: {
            label: 'เปิดสำรับ',
            onClick: () => navigate(`/app/decks/${deck.id}`),
          },
        })
      }
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      installingRef.current = false
      setInstallingId(null)
    }
  }

  return (
    <>
      <Seo
        title="สำรับพร้อมใช้งาน"
        description="เลือกสำรับแฟลชการ์ดสำเร็จรูปเพื่อเริ่มทบทวนได้ทันที"
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link to="/app" className={`${ghostButton} -ml-3 self-start`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          สำรับการ์ด
        </Link>

        <div className="mt-4">
          <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
            สำรับพร้อมใช้งาน
          </h1>
          <p className="mt-2 text-muted-foreground">
            เพิ่มสำรับตัวอย่างลงในเครื่องเพื่อเริ่มทบทวนได้ทันที แก้ไขการ์ดได้ภายหลัง
          </p>
        </div>

        <fieldset
          aria-label="กรองหมวดหมู่สำรับพร้อมใช้งาน"
          className="mt-8 flex min-w-0 flex-wrap gap-2"
        >
          {STARTER_DECK_CATEGORIES.map((item) => {
            const active = category === item
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                {item}
              </button>
            )
          })}
        </fieldset>

        <ul aria-label="รายการสำรับพร้อมใช้งาน" className="mt-6 grid gap-4 sm:grid-cols-2">
          {visibleTemplates.map((template) => {
            const cardCount = countStarterCards(template)
            const alreadyAdded = existingDeckNames.has(template.name)
            const isInstalling = installingId === template.id

            return (
              <li
                key={template.id}
                aria-label={template.name}
                className="flex flex-col justify-between gap-4 rounded-[24px] border border-border bg-card p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        template.badgeClass,
                      )}
                    >
                      {template.category}
                    </span>
                    {alreadyAdded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#35C98E]/18 px-2.5 py-0.5 text-xs font-semibold text-state-review-ink">
                        <Check className="size-3" aria-hidden="true" />
                        มีในสำรับแล้ว
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-foreground">
                    {template.name}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {template.description}
                  </p>
                  {template.id === 'tutorial' && (
                    <p className="mt-2 text-xs font-medium text-foreground/80">
                      เพิ่มการ์ดสอนใช้งาน 5 ใบและเปิดหน้าทบทวนทันที
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="font-mono text-xs text-muted-foreground">
                    {template.notes.length} โน้ต · {cardCount} การ์ด
                  </span>
                  <button
                    type="button"
                    disabled={decks === undefined || installingId !== null}
                    onClick={() => void handleInstall(template)}
                    className={alreadyAdded ? secondaryButton : primaryButton}
                  >
                    {template.id === 'tutorial' ? (
                      <Play className="size-4" aria-hidden="true" />
                    ) : (
                      <Plus className="size-4" aria-hidden="true" />
                    )}
                    {isInstalling
                      ? 'กำลังเพิ่ม…'
                      : template.id === 'tutorial'
                        ? alreadyAdded
                          ? 'เพิ่มชุดใหม่และเริ่มทบทวน'
                          : 'เพิ่มและเริ่มทบทวน'
                        : alreadyAdded
                          ? 'เพิ่มซ้ำอีกชุด'
                          : 'เพิ่มสำรับนี้'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
