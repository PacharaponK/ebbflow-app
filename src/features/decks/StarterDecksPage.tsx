import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, ChevronDown, ChevronUp, Play, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Seo } from '@/components/Seo'
import { listDecks, type CreateDeckNoteInput } from '@/db/repositories'
import type { Deck } from '@/db/types'
import { ghostButton, primaryButton, secondaryButton } from '@/features/app-shell/styles'
import { requestPersistentStorage } from '@/lib/backup'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import {
  countStarterCards,
  getStarterDeckCatalog,
  installStarterDeckByMeta,
  loadStarterDeckNotes,
  STARTER_DECK_CATEGORY_IDS,
  STARTER_DECK_CATEGORY_LABELS,
  type StarterDeckCategoryId,
  type StarterDeckMeta,
} from './starter-decks'

const PREVIEW_SAMPLE_COUNT = 5

interface PreviewState {
  status: 'loading' | 'ready' | 'error'
  notes?: readonly CreateDeckNoteInput[]
}

function firstLine(text: string): string {
  return text.split(/\r?\n/, 1)[0]?.trim() ?? text
}

/** Ready-made decks the user can preview and add with one click. */
export function StarterDecksPage() {
  const { locale, t } = useT()
  const navigate = useNavigate()
  const decks = useLiveQuery(() => listDecks(), [])
  const [category, setCategory] = useState<StarterDeckCategoryId>('all')
  const [installingId, setInstallingId] = useState<string | null>(null)
  const [openPreviews, setOpenPreviews] = useState<ReadonlySet<string>>(() => new Set())
  const [previewData, setPreviewData] = useState<Record<string, PreviewState>>({})
  const installingRef = useRef(false)

  const templates = getStarterDeckCatalog(locale)
  const categoryLabels = STARTER_DECK_CATEGORY_LABELS[locale]
  const installed = new Map<string, Deck>()
  for (const deck of decks ?? []) {
    if (
      deck.description &&
      deck.createdAt >= (installed.get(deck.description)?.createdAt ?? 0)
    )
      installed.set(deck.description, deck)
  }
  const visibleTemplates =
    category === 'all'
      ? templates
      : templates.filter((template) => template.category === category)

  // Load and refresh open preview panels whenever open decks or locale (th <-> en) change.
  useEffect(() => {
    if (openPreviews.size === 0) return
    let cancelled = false

    for (const id of openPreviews) {
      const key = `${locale}:${id}`
      void loadStarterDeckNotes(id, locale)
        .then((notes) => {
          if (cancelled) return
          setPreviewData((prev) =>
            prev[key]?.status === 'ready' && prev[key].notes === notes
              ? prev
              : { ...prev, [key]: { status: 'ready', notes } },
          )
        })
        .catch(() => {
          if (cancelled) return
          setPreviewData((prev) => ({
            ...prev,
            [key]: { status: 'error' },
          }))
        })
    }

    return () => {
      cancelled = true
    }
  }, [locale, openPreviews])

  function handleTogglePreview(id: string) {
    setOpenPreviews((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleInstall(template: StarterDeckMeta) {
    if (installingRef.current) return
    installingRef.current = true
    setInstallingId(template.id)
    try {
      const { deck, cardCount } = await installStarterDeckByMeta(template, locale)
      void requestPersistentStorage()
      if (template.id === 'tutorial') {
        void navigate(`/app/decks/${deck.id}/review`)
        toast.success(
          t(`เพิ่มสำรับ "${deck.name}" แล้ว`, `Added "${deck.name}"`),
          t(`เริ่มทบทวนได้เลย ${cardCount} การ์ด`, `Ready to review ${cardCount} cards`),
        )
      } else {
        toast.success(
          t(`เพิ่มสำรับ "${deck.name}" แล้ว`, `Added "${deck.name}"`),
          t(`ทั้งหมด ${cardCount} การ์ด`, `${cardCount} cards total`),
          {
            action: {
              label: t('เปิดสำรับ', 'Open deck'),
              onClick: () => navigate(`/app/decks/${deck.id}`),
            },
          },
        )
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t('เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.'),
      )
    } finally {
      installingRef.current = false
      setInstallingId(null)
    }
  }

  return (
    <>
      <Seo
        title={t('สำรับพร้อมใช้งาน', 'Starter decks')}
        description={t(
          'เลือกสำรับแฟลชการ์ดสำเร็จรูปเพื่อเริ่มทบทวนได้ทันที',
          'Pick ready-made flashcard decks and start reviewing right away.',
        )}
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link to="/app" className={`${ghostButton} -ml-3 self-start`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('สำรับการ์ด', 'Decks')}
        </Link>

        <div className="mt-4">
          <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
            {t('สำรับพร้อมใช้งาน', 'Starter decks')}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {t(
              'เพิ่มสำรับตัวอย่างลงในเครื่องเพื่อเริ่มทบทวนได้ทันที แก้ไขการ์ดได้ภายหลัง',
              'Add sample decks to your device to start reviewing immediately. You can edit any card later.',
            )}
          </p>
        </div>

        <fieldset
          aria-label={t('กรองหมวดหมู่สำรับพร้อมใช้งาน', 'Filter starter deck categories')}
          className="mt-8 flex min-w-0 flex-wrap gap-2"
        >
          {STARTER_DECK_CATEGORY_IDS.map((item) => {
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
                {categoryLabels[item]}
              </button>
            )
          })}
        </fieldset>

        <ul
          aria-label={t('รายการสำรับพร้อมใช้งาน', 'Starter decks list')}
          className="mt-6 grid gap-4 sm:grid-cols-2"
        >
          {visibleTemplates.map((template) => {
            const cardCount = countStarterCards(template)
            const addedDeck = installed.get(template.description)
            const isInstalling = installingId === template.id
            const isTutorial = template.id === 'tutorial'
            const isPreviewOpen = openPreviews.has(template.id)
            const previewKey = `${locale}:${template.id}`
            const preview = previewData[previewKey]
            const previewPanelId = `starter-preview-${template.id}`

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
                      {categoryLabels[template.category]}
                    </span>
                    {addedDeck && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#35C98E]/18 px-2.5 py-0.5 text-xs font-semibold text-state-review-ink">
                        <Check className="size-3" aria-hidden="true" />
                        {t('มีในสำรับแล้ว', 'Already added')}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-foreground">
                    {template.name}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {template.description}
                  </p>
                  {cardCount > template.noteCount && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {t(
                        `คำศัพท์ ${template.noteCount} คำ ฝึกได้ทั้งสองทิศทาง วันแรกเรียน ${template.noteCount} ใบ อีกด้านจะแยกวันให้`,
                        `${template.noteCount} words in both directions. Start with ${template.noteCount} cards today and study the reverse another day.`,
                      )}
                    </p>
                  )}

                  {isTutorial ? (
                    <p className="mt-2 text-xs font-medium text-foreground/80">
                      {t(
                        'เพิ่มการ์ดสอนใช้งาน 5 ใบและเปิดหน้าทบทวนทันที',
                        'Adds 5 tutorial cards and starts review immediately',
                      )}
                    </p>
                  ) : (
                    <div className="mt-3">
                      <button
                        type="button"
                        aria-expanded={isPreviewOpen}
                        aria-controls={previewPanelId}
                        onClick={() => handleTogglePreview(template.id)}
                        className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {isPreviewOpen ? (
                          <ChevronUp className="size-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="size-3.5" aria-hidden="true" />
                        )}
                        {isPreviewOpen
                          ? t('ซ่อนตัวอย่างคำศัพท์', 'Hide preview')
                          : t('ดูตัวอย่างคำศัพท์', 'Preview cards')}
                      </button>

                      {isPreviewOpen && (
                        <div
                          id={previewPanelId}
                          className="mt-2 rounded-2xl border border-border/80 bg-background/80 p-3.5"
                        >
                          {preview?.status === 'ready' && preview.notes ? (
                            <>
                              <dl className="space-y-2.5">
                                {preview.notes
                                  .slice(0, PREVIEW_SAMPLE_COUNT)
                                  .map((note, idx) => (
                                    <div
                                      key={`${template.id}-sample-${idx}`}
                                      className="text-xs leading-relaxed"
                                    >
                                      <dt className="font-semibold text-foreground">
                                        {note.front}
                                      </dt>
                                      <dd className="text-muted-foreground">
                                        {firstLine(note.back)}
                                      </dd>
                                    </div>
                                  ))}
                              </dl>
                              <p className="mt-3 border-t border-border/70 pt-2 font-mono text-[11px] text-muted-foreground">
                                {t(
                                  `ตัวอย่าง ${Math.min(PREVIEW_SAMPLE_COUNT, preview.notes.length)} จาก ${template.noteCount} โน้ต`,
                                  `Showing ${Math.min(PREVIEW_SAMPLE_COUNT, preview.notes.length)} of ${template.noteCount} notes`,
                                )}
                              </p>
                            </>
                          ) : preview?.status === 'error' ? (
                            <p className="text-xs text-destructive">
                              {t(
                                'โหลดตัวอย่างคำศัพท์ไม่สำเร็จ ลองกดใหม่อีกครั้ง',
                                'Could not load preview. Please try again.',
                              )}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              {t('กำลังโหลดตัวอย่าง…', 'Loading preview…')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="font-mono text-xs text-muted-foreground">
                    {t(
                      `${template.noteCount} โน้ต · ${cardCount} การ์ด`,
                      `${template.noteCount} notes · ${cardCount} cards`,
                    )}
                  </span>
                  {addedDeck && (
                    <Link
                      className={primaryButton}
                      to={`/app/decks/${addedDeck.id}/review`}
                    >
                      <Play className="size-4" aria-hidden="true" />
                      {t('เริ่มทบทวน', 'Study now')}
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={decks === undefined || installingId !== null}
                    onClick={() => void handleInstall(template)}
                    className={addedDeck ? secondaryButton : primaryButton}
                  >
                    {isTutorial ? (
                      <Play className="size-4" aria-hidden="true" />
                    ) : (
                      <Plus className="size-4" aria-hidden="true" />
                    )}
                    {isInstalling
                      ? t('กำลังเพิ่ม…', 'Adding…')
                      : isTutorial
                        ? addedDeck
                          ? t('เพิ่มชุดใหม่และเริ่มทบทวน', 'Add again & review')
                          : t('เพิ่มและเริ่มทบทวน', 'Add & start review')
                        : addedDeck
                          ? t('เพิ่มซ้ำอีกชุด', 'Add another copy')
                          : t('เพิ่มสำรับนี้', 'Add deck')}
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
