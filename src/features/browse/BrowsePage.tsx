import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  FolderInput,
  Info,
  Pause,
  Pencil,
  Play,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
} from 'lucide-react'
import { type FormEvent, useDeferredValue, useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Seo } from '@/components/Seo'
import { CardInfoDialog } from '@/features/cards/CardInfoDialog'
import {
  addTagsToNotes,
  deleteNotes,
  moveNotes,
  parseTags,
  removeTagsFromNotes,
  restoreNotes,
  setCardsSuspended,
} from '@/db/repositories'
import { type Card, CardState, type Deck, type ID } from '@/db/types'
import {
  dangerButton,
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { DAY_MS, formatInterval, learningDayStart } from '@/lib/time'
import { toast } from '@/lib/toast'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'
import { DEFAULT_ROLLOVER_HOUR } from '@/scheduler/defaults'
import { cardPreview, loadBrowseData } from './browse-data'
import {
  addTerm,
  type BrowseRow,
  CARD_STATUSES,
  type CardStatus,
  DEFAULT_DIRECTION,
  filterRows,
  isCardStatus,
  SORT_KEYS,
  type SortDirection,
  type SortKey,
  sortRows,
} from './card-search'
import { buildDeckTree, displayDeckName, flattenTree } from '@/lib/deck-tree'
import { intlLocale, type Locale, tx, useT } from '@/lib/i18n'
import { timedAsync } from '@/lib/perf'

const PAGE_SIZE = 100

const STATUS_LABELS_BY_LOCALE: Record<Locale, Record<CardStatus, string>> = {
  th: {
    new: 'ใหม่',
    learn: 'กำลังเรียน',
    review: 'ทบทวน',
    due: 'ถึงกำหนดวันนี้',
    suspended: 'พักไว้',
  },
  en: {
    new: 'New',
    learn: 'Learning',
    review: 'Review',
    due: 'Due today',
    suspended: 'Suspended',
  },
}

const SORT_LABELS_BY_LOCALE: Record<Locale, Record<SortKey, string>> = {
  th: {
    created: 'วันที่สร้าง',
    due: 'วันถึงกำหนด',
    interval: 'ระยะห่างการทบทวน',
    difficulty: 'ความยาก',
    lapses: 'จำนวนครั้งที่ลืม',
    reps: 'จำนวนครั้งที่ทบทวน',
  },
  en: {
    created: 'Date created',
    due: 'Due date',
    interval: 'Review interval',
    difficulty: 'Difficulty',
    lapses: 'Lapses',
    reps: 'Reviews',
  },
}

const SEARCH_EXAMPLES_BY_LOCALE: Record<Locale, { term: string; meaning: string }[]> = {
  th: [
    { term: 'แมว', meaning: 'การ์ดที่มีคำนี้' },
    { term: '"ขอบคุณ มาก"', meaning: 'ทั้งวลี รวมช่องว่าง' },
    { term: 'tag:n5', meaning: 'การ์ดที่มีแท็กนี้ (tag:none = ไม่มีแท็ก)' },
    { term: 'deck:ภาษา*', meaning: 'สำรับที่ชื่อขึ้นต้นด้วย "ภาษา"' },
    {
      term: 'is:due',
      meaning: 'ถึงกำหนดวันนี้ (หรือ is:new, is:learn, is:review, is:suspended)',
    },
    { term: '-tag:verb', meaning: 'ใส่ - ข้างหน้าเพื่อไม่เอาการ์ดที่ตรงกัน' },
  ],
  en: [
    { term: 'cat', meaning: 'Cards containing this word' },
    { term: '"thank you"', meaning: 'Exact phrase, including spaces' },
    { term: 'tag:n5', meaning: 'Cards with this tag (tag:none = untagged)' },
    { term: 'deck:Japanese*', meaning: 'Decks whose name starts with "Japanese"' },
    {
      term: 'is:due',
      meaning: 'Due today (or is:new, is:learn, is:review, is:suspended)',
    },
    { term: '-tag:verb', meaning: 'Prefix with - to exclude matching cards' },
  ],
}

function errorMessage(error: unknown, locale: Locale): string {
  return error instanceof Error
    ? error.message
    : tx(locale, 'เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.')
}

function isSortKey(value: string | null): value is SortKey {
  return (SORT_KEYS as readonly (string | null)[]).includes(value)
}

/** Every card in every deck: search, filter, sort and change many at once. */
export function BrowsePage() {
  const { locale, t } = useT()
  const statusLabels = STATUS_LABELS_BY_LOCALE[locale]
  const sortLabels = SORT_LABELS_BY_LOCALE[locale]
  const searchExamples = SEARCH_EXAMPLES_BY_LOCALE[locale]
  const now = useNow()
  const data = useLiveQuery(() => timedAsync('browse-load', loadBrowseData), [])
  const [params, setParams] = useSearchParams()
  const searchId = useId()
  const deckFilterId = useId()
  const statusFilterId = useId()
  const sortId = useId()

  const query = params.get('q') ?? ''
  const deckId = params.get('deck') ?? ''
  const statusParam = params.get('status') ?? ''
  const status = isCardStatus(statusParam) ? statusParam : undefined
  const sortParam = params.get('sort')
  const sort: SortKey = isSortKey(sortParam) ? sortParam : 'created'
  const dirParam = params.get('dir')
  const direction: SortDirection =
    dirParam === 'asc' || dirParam === 'desc' ? dirParam : DEFAULT_DIRECTION[sort]

  const deferredQuery = useDeferredValue(query)
  const orderedDecks = useMemo(
    () => (data ? flattenTree(buildDeckTree(data.decks)).map((node) => node.deck) : []),
    [data],
  )
  const deck = data?.decks.find((item) => item.id === deckId)
  const results = useMemo(() => {
    if (!data) return []
    const filtered = filterRows(data.rows, {
      query: deferredQuery,
      deck,
      status,
      now,
      rolloverHour: DEFAULT_ROLLOVER_HOUR,
    })
    return sortRows(filtered, sort, direction)
  }, [data, deferredQuery, deck, status, now, sort, direction])

  const [selected, setSelected] = useState<ReadonlySet<ID>>(() => new Set())
  const [infoCardId, setInfoCardId] = useState<ID | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersPanelId = useId()
  const selectedRows = results.filter((row) => selected.has(row.card.id))
  const allSelected = results.length > 0 && selectedRows.length === results.length

  const filterKey = `${deferredQuery}|${deckId}|${statusParam}|${sort}|${direction}`
  const [shown, setShown] = useState({ key: filterKey, count: PAGE_SIZE })
  const shownCount = shown.key === filterKey ? shown.count : PAGE_SIZE
  const hasFilters = Boolean(query || deckId || status)
  const activeFilterCount = Number(Boolean(deck)) + Number(Boolean(status))

  function update(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  function toggleRow(id: ID) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev)
      for (const row of results) {
        if (allSelected) next.delete(row.card.id)
        else next.add(row.card.id)
      }
      return next
    })
  }

  return (
    <>
      <Seo
        title={t('การ์ดทั้งหมด', 'All cards')}
        description={t(
          'ค้นหาและจัดการการ์ดทุกใบใน Ebbflow',
          'Search and manage every card in Ebbflow',
        )}
        locale={locale}
        noindex
      />
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-5 sm:px-10 sm:py-14">
        <h1 className="font-display text-3xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
          {t('การ์ดทั้งหมด', 'All cards')}
        </h1>

        <div className="mt-4 flex flex-col gap-2.5 sm:mt-8 sm:gap-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <label htmlFor={searchId} className="sr-only">
                {t('ค้นหาการ์ด', 'Search cards')}
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                className={cn(fieldClass, 'pl-11')}
                value={query}
                onChange={(event) => update({ q: event.target.value })}
                placeholder={t('ค้นหาการ์ดหรือแท็ก', 'Search cards or tags')}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls={filtersPanelId}
              onClick={() => setFiltersOpen((open) => !open)}
              className={cn(
                secondaryButton,
                'shrink-0 px-3.5 py-2.5 sm:hidden',
                (filtersOpen || activeFilterCount > 0) && 'border-ring',
              )}
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              <span>{t('ตัวกรอง', 'Filters')}</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          <div
            id={filtersPanelId}
            className={cn('flex flex-col gap-3', !filtersOpen && 'max-sm:hidden')}
          >
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label htmlFor={deckFilterId} className={labelClass}>
                  {t('สำรับ', 'Deck')}
                </label>
                <select
                  id={deckFilterId}
                  className={fieldClass}
                  value={deck ? deckId : ''}
                  onChange={(event) => update({ deck: event.target.value })}
                >
                  <option value="">{t('ทุกสำรับ', 'All decks')}</option>
                  {orderedDecks.map((item) => (
                    <option key={item.id} value={item.id}>
                      {displayDeckName(item.name)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label htmlFor={statusFilterId} className={labelClass}>
                  {t('สถานะ', 'Status')}
                </label>
                <select
                  id={statusFilterId}
                  className={fieldClass}
                  value={status ?? ''}
                  onChange={(event) => update({ status: event.target.value })}
                >
                  <option value="">{t('ทุกสถานะ', 'All statuses')}</option>
                  {CARD_STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {statusLabels[item]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label htmlFor={sortId} className={labelClass}>
                  {t('เรียงตาม', 'Sort by')}
                </label>
                <select
                  id={sortId}
                  className={fieldClass}
                  value={sort}
                  onChange={(event) => update({ sort: event.target.value, dir: null })}
                >
                  {SORT_KEYS.map((item) => (
                    <option key={item} value={item}>
                      {sortLabels[item]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => update({ dir: direction === 'asc' ? 'desc' : 'asc' })}
                aria-label={t(
                  `ลำดับการเรียง: ${direction === 'asc' ? 'น้อยไปมาก' : 'มากไปน้อย'} (กดเพื่อสลับ)`,
                  `Sort order: ${direction === 'asc' ? 'Ascending' : 'Descending'} (click to toggle)`,
                )}
              >
                {direction === 'asc' ? (
                  <ArrowUpNarrowWide className="size-4" aria-hidden="true" />
                ) : (
                  <ArrowDownWideNarrow className="size-4" aria-hidden="true" />
                )}
                {direction === 'asc'
                  ? t('น้อยไปมาก', 'Ascending')
                  : t('มากไปน้อย', 'Descending')}
              </button>
            </div>

            <details className="text-sm text-muted-foreground">
              <summary className="w-fit cursor-pointer rounded-full font-medium hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                {t('วิธีค้นหา', 'Search tips')}
              </summary>
              <dl className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
                {searchExamples.map((example) => (
                  <div key={example.term} className="contents">
                    <dt>
                      <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                        {example.term}
                      </code>
                    </dt>
                    <dd>{example.meaning}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>
        </div>

        {data === undefined ? (
          <div aria-busy="true" className="mt-8 flex flex-col gap-3">
            <span className="sr-only">{t('กำลังโหลดการ์ด…', 'Loading cards…')}</span>
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : data.rows.length === 0 ? (
          <div className={`${panelClass} mt-8 text-center`}>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {t('ยังไม่มีการ์ด', 'No cards yet')}
            </h2>
            <p className="mt-2 text-muted-foreground">
              {t(
                'สร้างสำรับแล้วเพิ่มการ์ด หรือเลือกจากสำรับพร้อมใช้งาน',
                'Create a deck and add cards, or pick from starter decks.',
              )}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/app" className={primaryButton}>
                {t('ไปที่สำรับการ์ด', 'Go to decks')}
              </Link>
              <Link to="/app/starter-decks" className={secondaryButton}>
                {t('สำรับพร้อมใช้งาน', 'Starter decks')}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="sticky top-0 z-10 -mx-2 mt-2 flex max-h-[55svh] flex-col gap-2 overflow-y-auto bg-background px-2 py-2 sm:mt-4 sm:py-3">
              {hasFilters && (
                <fieldset
                  aria-label={t('ตัวกรองที่ใช้งานอยู่', 'Active filters')}
                  className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs"
                >
                  {query && (
                    <button
                      type="button"
                      aria-label={t(`ล้างคำค้น ${query}`, `Clear search ${query}`)}
                      onClick={() => update({ q: null })}
                      className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-lg border border-border bg-card px-2.5 hover:bg-secondary"
                    >
                      <span className="truncate">{query}</span>
                      <X className="size-3 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                  {deck && (
                    <button
                      type="button"
                      onClick={() => update({ deck: null })}
                      className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span className="truncate">
                        {t('สำรับ', 'Deck')}: {displayDeckName(deck.name)}
                      </span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}
                  {status && (
                    <button
                      type="button"
                      onClick={() => update({ status: null })}
                      className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span>
                        {t('สถานะ', 'Status')}: {statusLabels[status]}
                      </span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => update({ q: null, deck: null, status: null })}
                    className="min-h-8 rounded-lg px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {t('ล้างตัวกรอง', 'Clear filters')}
                  </button>
                </fieldset>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-foreground">
                  <input
                    type="checkbox"
                    className="size-5 accent-primary pointer-coarse:size-6"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = selectedRows.length > 0 && !allSelected
                    }}
                    onChange={toggleAll}
                    disabled={results.length === 0}
                  />
                  {t('เลือกทั้งหมด', 'Select all')}
                </label>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {selectedRows.length > 0
                    ? t(
                        `เลือก ${selectedRows.length} จาก ${results.length} การ์ด`,
                        `${selectedRows.length} of ${results.length} selected`,
                      )
                    : t(
                        `พบ ${results.length} การ์ด`,
                        `${results.length} ${results.length === 1 ? 'card' : 'cards'}`,
                      )}
                </p>
              </div>
              {selectedRows.length > 0 && (
                <BulkActions
                  selectedRows={selectedRows}
                  allRows={data.rows}
                  decks={orderedDecks}
                  onDeleted={() => setSelected(new Set())}
                />
              )}
            </div>

            {results.length === 0 ? (
              <div className={`${panelClass} mt-2 text-center`}>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  {t('ไม่พบการ์ดที่ตรงกับการค้นหา', 'No matching cards')}
                </h2>
                {hasFilters && (
                  <button
                    type="button"
                    className={`${secondaryButton} mt-6`}
                    onClick={() => update({ q: null, deck: null, status: null })}
                  >
                    <X className="size-4" aria-hidden="true" />
                    {t('ล้างการค้นหา', 'Clear search')}
                  </button>
                )}
              </div>
            ) : (
              <>
                <ul
                  className="mt-2 flex flex-col gap-3"
                  aria-label={t('รายการการ์ด', 'Card list')}
                >
                  {results.slice(0, shownCount).map((row) => (
                    <CardRow
                      key={row.card.id}
                      row={row}
                      now={now}
                      selected={selected.has(row.card.id)}
                      onToggle={() => toggleRow(row.card.id)}
                      onTag={(tag) => update({ q: addTerm(query, 'tag', tag) })}
                      onInfo={() => setInfoCardId(row.card.id)}
                    />
                  ))}
                </ul>
                {results.length > shownCount && (
                  <button
                    type="button"
                    className={`${secondaryButton} mt-6 self-center`}
                    onClick={() =>
                      setShown({ key: filterKey, count: shownCount + PAGE_SIZE })
                    }
                  >
                    {t(
                      `แสดงเพิ่ม (${results.length - shownCount} การ์ด)`,
                      `Show more (${results.length - shownCount} remaining)`,
                    )}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </section>
      <CardInfoDialog cardId={infoCardId} onClose={() => setInfoCardId(null)} />
    </>
  )
}

const STATE_PILLS_BY_LOCALE: Record<
  Locale,
  Record<CardState, { label: string; className: string }>
> = {
  th: {
    [CardState.New]: { label: 'ใหม่', className: 'bg-state-new/12 text-state-new-ink' },
    [CardState.Learning]: {
      label: 'กำลังเรียน',
      className: 'bg-state-learn/15 text-state-learn-ink',
    },
    [CardState.Relearning]: {
      label: 'เรียนซ้ำ',
      className: 'bg-state-learn/15 text-state-learn-ink',
    },
    [CardState.Review]: {
      label: 'ทบทวน',
      className: 'bg-state-review/15 text-state-review-ink',
    },
  },
  en: {
    [CardState.New]: { label: 'New', className: 'bg-state-new/12 text-state-new-ink' },
    [CardState.Learning]: {
      label: 'Learning',
      className: 'bg-state-learn/15 text-state-learn-ink',
    },
    [CardState.Relearning]: {
      label: 'Relearning',
      className: 'bg-state-learn/15 text-state-learn-ink',
    },
    [CardState.Review]: {
      label: 'Review',
      className: 'bg-state-review/15 text-state-review-ink',
    },
  },
}

function cardKind(row: BrowseRow, locale: Locale): string {
  switch (row.note.type) {
    case 'basic':
      return tx(locale, 'พื้นฐาน', 'Basic')
    case 'basic-reversed':
      return row.card.ordinal === 1
        ? tx(locale, 'ไป-กลับ · ขากลับ', 'Reversed · Back → Front')
        : tx(locale, 'ไป-กลับ · ขาไป', 'Reversed · Front → Back')
    case 'cloze':
      return tx(
        locale,
        `เติมคำ · ช่องที่ ${row.card.ordinal}`,
        `Cloze · Blank ${row.card.ordinal}`,
      )
  }
}

function dueLabel(card: Card, now: number, locale: Locale): string | null {
  if (card.state === CardState.New) return null
  const today = learningDayStart(now, DEFAULT_ROLLOVER_HOUR)
  const dueDay = learningDayStart(card.due, DEFAULT_ROLLOVER_HOUR)
  const days = Math.round((dueDay - today) / DAY_MS)
  if (days < 0)
    return tx(
      locale,
      `เลยกำหนด ${-days} วัน`,
      `${-days} ${-days === 1 ? 'day' : 'days'} overdue`,
    )
  if (days === 0)
    return card.due <= now
      ? tx(locale, 'ถึงกำหนดแล้ว', 'Due now')
      : tx(locale, 'ถึงกำหนดวันนี้', 'Due today')
  if (days === 1) return tx(locale, 'ถึงกำหนดพรุ่งนี้', 'Due tomorrow')
  return tx(locale, `ถึงกำหนดอีก ${days} วัน`, `Due in ${days} days`)
}

function formatDueDate(timestamp: number, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp)
}

function CardRow({
  row,
  now,
  selected,
  onToggle,
  onTag,
  onInfo,
}: {
  row: BrowseRow
  now: number
  selected: boolean
  onToggle: () => void
  onTag: (tag: string) => void
  onInfo: () => void
}) {
  const { locale, t } = useT()
  const { card, note, deck } = row
  const { question, answer } = useMemo(() => cardPreview(note, card), [note, card])
  const state = STATE_PILLS_BY_LOCALE[locale][card.state]
  const due = dueLabel(card, now, locale)
  const isNew = card.state === CardState.New

  return (
    <li
      aria-label={question}
      className={cn(
        'flex items-start gap-3 rounded-2xl border bg-card px-3.5 py-3 sm:px-5 sm:py-4',
        selected ? 'border-ring bg-card' : 'border-border',
      )}
    >
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 cursor-pointer accent-primary pointer-coarse:size-6"
        checked={selected}
        onChange={onToggle}
        aria-label={t(`เลือกการ์ด ${question}`, `Select card ${question}`)}
      />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium break-words text-foreground">{question}</p>
        {answer && (
          <p className="mt-0.5 line-clamp-1 text-sm break-words text-muted-foreground">
            {answer}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground sm:mt-2.5 sm:gap-x-3 sm:gap-y-1.5">
          <span
            className={cn('rounded-full px-2.5 py-0.5 font-semibold', state.className)}
          >
            {state.label}
          </span>
          {card.suspended && (
            <span className="rounded-full bg-muted px-2.5 py-0.5 font-semibold text-foreground">
              {t('พักไว้', 'Suspended')}
            </span>
          )}
          <span className="font-medium wrap-anywhere text-foreground">
            {displayDeckName(deck.name)}
          </span>
          <span>{cardKind(row, locale)}</span>
          {due && <span title={formatDueDate(card.due, locale)}>{due}</span>}
          {!isNew && card.scheduledDays > 0 && (
            <span>
              {t('ระยะห่าง', 'Interval')}{' '}
              {formatInterval(card.scheduledDays * DAY_MS, locale)}
            </span>
          )}
          {!isNew && (
            <span>
              {t('ความยาก', 'Difficulty')} {card.difficulty.toFixed(1)}/10
            </span>
          )}
          {card.lapses > 0 && (
            <span>
              {t(
                `ลืม ${card.lapses} ครั้ง`,
                `${card.lapses} ${card.lapses === 1 ? 'lapse' : 'lapses'}`,
              )}
            </span>
          )}
          {note.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTag(tag)}
              className="rounded-full border border-border px-2 py-0.5 font-mono transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              aria-label={t(`ค้นหาแท็ก ${tag}`, `Filter by tag #${tag}`)}
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>
      <div className="-my-1 flex shrink-0 flex-col gap-1 sm:flex-row">
        <button
          type="button"
          className={ghostButton}
          onClick={onInfo}
          aria-label={t(`ข้อมูล การ์ด ${question}`, `Info for card ${question}`)}
        >
          <Info className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">{t('ข้อมูล', 'Info')}</span>
        </button>
        <Link
          to={`/app/decks/${deck.id}?edit=${note.id}`}
          className={ghostButton}
          aria-label={t(`แก้ไข โน้ต ${question}`, `Edit note ${question}`)}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">{t('แก้ไข', 'Edit')}</span>
        </Link>
      </div>
    </li>
  )
}

type BulkMode = 'idle' | 'move' | 'tags' | 'delete'

function BulkActions({
  selectedRows,
  allRows,
  decks,
  onDeleted,
}: {
  selectedRows: readonly BrowseRow[]
  allRows: readonly BrowseRow[]
  decks: readonly Deck[]
  onDeleted: () => void
}) {
  const { locale, t } = useT()
  const [mode, setMode] = useState<BulkMode>('idle')
  const [busy, setBusy] = useState(false)
  const [targetDeckId, setTargetDeckId] = useState('')
  const [tagInput, setTagInput] = useState('')
  const moveId = useId()
  const tagsId = useId()

  const cardIds = selectedRows.map((row) => row.card.id)
  const noteIds = [...new Set(selectedRows.map((row) => row.note.id))]
  const noteSet = new Set(noteIds)
  const noteCardCount = allRows.filter((row) => noteSet.has(row.note.id)).length
  const canSuspend = selectedRows.some((row) => !row.card.suspended)
  const canUnsuspend = selectedRows.some((row) => row.card.suspended)
  const noteScope =
    noteCardCount > noteIds.length
      ? t(
          `${noteIds.length} โน้ต (รวม ${noteCardCount} การ์ด)`,
          `${noteIds.length} ${noteIds.length === 1 ? 'note' : 'notes'} (${noteCardCount} cards)`,
        )
      : t(
          `${noteIds.length} โน้ต`,
          `${noteIds.length} ${noteIds.length === 1 ? 'note' : 'notes'}`,
        )

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } catch (err) {
      toast.error(errorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  const suspend = (suspended: boolean) =>
    run(async () => {
      const count = await setCardsSuspended(cardIds, suspended)
      toast.success(
        suspended
          ? t(
              `พักการ์ด ${count} ใบแล้ว`,
              `Suspended ${count} ${count === 1 ? 'card' : 'cards'}`,
            )
          : t(
              `เลิกพักการ์ด ${count} ใบแล้ว`,
              `Unsuspended ${count} ${count === 1 ? 'card' : 'cards'}`,
            ),
        suspended
          ? t('การ์ดที่พักไว้จะไม่ขึ้นมาให้ทบทวน', 'Suspended cards are hidden from reviews.')
          : undefined,
      )
    })

  const handleMove = (event: FormEvent) => {
    event.preventDefault()
    const target = decks.find((item) => item.id === targetDeckId)
    if (!target) return
    void run(async () => {
      const count = await moveNotes(noteIds, target.id)
      toast.success(
        t(
          `ย้าย ${count} โน้ตไปที่ "${target.name}" แล้ว`,
          `Moved ${count} ${count === 1 ? 'note' : 'notes'} to "${target.name}"`,
        ),
      )
      setMode('idle')
    })
  }

  const handleTags = (remove: boolean) => {
    const tags = parseTags(tagInput)
    if (tags.length === 0) return
    void run(async () => {
      const count = remove
        ? await removeTagsFromNotes(noteIds, tags)
        : await addTagsToNotes(noteIds, tags)
      toast.success(
        remove
          ? t(
              `ลบแท็กออกจาก ${count} โน้ตแล้ว`,
              `Removed tags from ${count} ${count === 1 ? 'note' : 'notes'}`,
            )
          : t(
              `เพิ่มแท็กให้ ${count} โน้ตแล้ว`,
              `Added tags to ${count} ${count === 1 ? 'note' : 'notes'}`,
            ),
      )
      setTagInput('')
      setMode('idle')
    })
  }

  const handleDelete = () =>
    run(async () => {
      const deletedAt = Date.now()
      const count = await deleteNotes(noteIds, deletedAt)
      onDeleted()
      setMode('idle')
      toast.info(
        t(`ลบ ${count} โน้ตแล้ว`, `Deleted ${count} ${count === 1 ? 'note' : 'notes'}`),
        undefined,
        {
          action: {
            label: t('เลิกทำ', 'Undo'),
            onClick: async () => {
              const restored = await restoreNotes(noteIds, deletedAt)
              if (restored > 0)
                toast.success(
                  t(
                    `กู้คืน ${restored} โน้ตแล้ว`,
                    `Restored ${restored} ${restored === 1 ? 'note' : 'notes'}`,
                  ),
                )
            },
          },
        },
      )
    })

  const bulkBtn = cn(
    ghostButton,
    'min-h-10 px-1 py-1.5 text-xs max-sm:flex-col max-sm:gap-1 sm:px-3 sm:py-2 sm:text-sm',
  )

  return (
    <fieldset
      aria-label={t('จัดการการ์ดที่เลือก', 'Bulk actions for selected cards')}
      className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-card p-2 sm:gap-3 sm:p-3"
    >
      <div className="grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
        <button
          type="button"
          className={bulkBtn}
          disabled={busy || !canSuspend}
          onClick={() => void suspend(true)}
        >
          <Pause className="size-3.5" aria-hidden="true" />
          {t('พักการ์ด', 'Suspend')}
        </button>
        <button
          type="button"
          className={bulkBtn}
          disabled={busy || !canUnsuspend}
          onClick={() => void suspend(false)}
        >
          <Play className="size-3.5" aria-hidden="true" />
          {t('เลิกพัก', 'Unsuspend')}
        </button>
        <button
          type="button"
          className={cn(bulkBtn, mode === 'move' && 'bg-secondary text-foreground')}
          aria-expanded={mode === 'move'}
          onClick={() => setMode(mode === 'move' ? 'idle' : 'move')}
        >
          <FolderInput className="size-3.5" aria-hidden="true" />
          {t('ย้ายสำรับ', 'Move deck')}
        </button>
        <button
          type="button"
          className={cn(bulkBtn, mode === 'tags' && 'bg-secondary text-foreground')}
          aria-expanded={mode === 'tags'}
          onClick={() => setMode(mode === 'tags' ? 'idle' : 'tags')}
        >
          <Tags className="size-3.5" aria-hidden="true" />
          {t('แท็ก', 'Tags')}
        </button>
        <button
          type="button"
          className={cn(
            bulkBtn,
            'text-destructive',
            mode === 'delete' && 'bg-secondary text-foreground',
          )}
          aria-expanded={mode === 'delete'}
          onClick={() => setMode(mode === 'delete' ? 'idle' : 'delete')}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          {t('ลบ', 'Delete')}
        </button>
      </div>

      {mode === 'move' && (
        <form onSubmit={handleMove} className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label htmlFor={moveId} className={labelClass}>
              {t(`ย้าย ${noteScope} ไปที่สำรับ`, `Move ${noteScope} to deck`)}
            </label>
            <select
              id={moveId}
              className={fieldClass}
              value={targetDeckId}
              onChange={(event) => setTargetDeckId(event.target.value)}
              required
            >
              <option value="" disabled>
                {t('เลือกสำรับ', 'Choose a deck')}
              </option>
              {decks.map((item) => (
                <option key={item.id} value={item.id}>
                  {displayDeckName(item.name)}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className={primaryButton}
            disabled={busy || !targetDeckId}
          >
            {t('ย้าย', 'Move')}
          </button>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setMode('idle')}
          >
            {t('ยกเลิก', 'Cancel')}
          </button>
        </form>
      )}

      {mode === 'tags' && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            handleTags(false)
          }}
          className="flex flex-wrap items-end gap-2"
        >
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label htmlFor={tagsId} className={labelClass}>
              {t(
                `แท็กของ ${noteScope} (คั่นด้วยช่องว่าง)`,
                `Tags for ${noteScope} (space-separated)`,
              )}
            </label>
            <input
              id={tagsId}
              className={fieldClass}
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              placeholder={t('เช่น verb n5', 'e.g. verb n5')}
              autoComplete="off"
            />
          </div>
          <button
            type="submit"
            className={primaryButton}
            disabled={busy || parseTags(tagInput).length === 0}
          >
            {t('เพิ่มแท็ก', 'Add tags')}
          </button>
          <button
            type="button"
            className={secondaryButton}
            disabled={busy || parseTags(tagInput).length === 0}
            onClick={() => handleTags(true)}
          >
            {t('ลบแท็ก', 'Remove tags')}
          </button>
        </form>
      )}

      {mode === 'delete' && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-2 text-sm text-foreground">
            {t(
              `ลบ ${noteScope}? การ์ดทุกใบของโน้ตเหล่านี้จะถูกลบด้วย`,
              `Delete ${noteScope}? All cards from these notes will be deleted too.`,
            )}
          </p>
          <button
            type="button"
            className={dangerButton}
            disabled={busy}
            onClick={() => void handleDelete()}
          >
            {t('ยืนยันลบ', 'Confirm delete')}
          </button>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setMode('idle')}
          >
            {t('ยกเลิก', 'Cancel')}
          </button>
        </div>
      )}
    </fieldset>
  )
}
