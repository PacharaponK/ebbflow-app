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
import { timedAsync } from '@/lib/perf'

const PAGE_SIZE = 100

const STATUS_LABELS: Record<CardStatus, string> = {
  new: 'ใหม่',
  learn: 'กำลังเรียน',
  review: 'ทบทวน',
  due: 'ถึงกำหนดวันนี้',
  suspended: 'พักไว้',
}

const SORT_LABELS: Record<SortKey, string> = {
  created: 'วันที่สร้าง',
  due: 'วันถึงกำหนด',
  interval: 'ระยะห่างการทบทวน',
  difficulty: 'ความยาก',
  lapses: 'จำนวนครั้งที่ลืม',
  reps: 'จำนวนครั้งที่ทบทวน',
}

const SEARCH_EXAMPLES: { term: string; meaning: string }[] = [
  { term: 'แมว', meaning: 'การ์ดที่มีคำนี้' },
  { term: '"ขอบคุณ มาก"', meaning: 'ทั้งวลี รวมช่องว่าง' },
  { term: 'tag:n5', meaning: 'การ์ดที่มีแท็กนี้ (tag:none = ไม่มีแท็ก)' },
  { term: 'deck:ภาษา*', meaning: 'สำรับที่ชื่อขึ้นต้นด้วย "ภาษา"' },
  {
    term: 'is:due',
    meaning: 'ถึงกำหนดวันนี้ (หรือ is:new, is:learn, is:review, is:suspended)',
  },
  { term: '-tag:verb', meaning: 'ใส่ - ข้างหน้าเพื่อไม่เอาการ์ดที่ตรงกัน' },
]

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

function isSortKey(value: string | null): value is SortKey {
  return (SORT_KEYS as readonly (string | null)[]).includes(value)
}

/** Every card in every deck: search, filter, sort and change many at once. */
export function BrowsePage() {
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
      <Seo title="การ์ดทั้งหมด" description="ค้นหาและจัดการการ์ดทุกใบใน Ebbflow" noindex />
      <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-5 sm:px-10 sm:py-14">
        <h1 className="font-display text-3xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
          การ์ดทั้งหมด
        </h1>

        <div className="mt-4 flex flex-col gap-2.5 sm:mt-8 sm:gap-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <label htmlFor={searchId} className="sr-only">
                ค้นหาการ์ด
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
                placeholder="ค้นหาคำในการ์ด หรือ tag:แท็ก, is:due"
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
              <span>ตัวกรอง</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {(deck || status) && (
            <div
              aria-label="ตัวกรองที่ใช้งานอยู่"
              className="flex flex-wrap items-center gap-1.5 text-xs"
            >
              {deck && (
                <button
                  type="button"
                  onClick={() => update({ deck: null })}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span>สำรับ: {displayDeckName(deck.name)}</span>
                  <X className="size-3" aria-hidden="true" />
                </button>
              )}
              {status && (
                <button
                  type="button"
                  onClick={() => update({ status: null })}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span>สถานะ: {STATUS_LABELS[status]}</span>
                  <X className="size-3" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => update({ q: null, deck: null, status: null })}
                className="rounded-full px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                ล้างตัวกรอง
              </button>
            </div>
          )}

          <div
            id={filtersPanelId}
            className={cn('flex flex-col gap-3', !filtersOpen && 'max-sm:hidden')}
          >
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label htmlFor={deckFilterId} className={labelClass}>
                  สำรับ
                </label>
                <select
                  id={deckFilterId}
                  className={fieldClass}
                  value={deck ? deckId : ''}
                  onChange={(event) => update({ deck: event.target.value })}
                >
                  <option value="">ทุกสำรับ</option>
                  {orderedDecks.map((item) => (
                    <option key={item.id} value={item.id}>
                      {displayDeckName(item.name)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label htmlFor={statusFilterId} className={labelClass}>
                  สถานะ
                </label>
                <select
                  id={statusFilterId}
                  className={fieldClass}
                  value={status ?? ''}
                  onChange={(event) => update({ status: event.target.value })}
                >
                  <option value="">ทุกสถานะ</option>
                  {CARD_STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {STATUS_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-40 flex-1 flex-col gap-1">
                <label htmlFor={sortId} className={labelClass}>
                  เรียงตาม
                </label>
                <select
                  id={sortId}
                  className={fieldClass}
                  value={sort}
                  onChange={(event) => update({ sort: event.target.value, dir: null })}
                >
                  {SORT_KEYS.map((item) => (
                    <option key={item} value={item}>
                      {SORT_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => update({ dir: direction === 'asc' ? 'desc' : 'asc' })}
                aria-label={`ลำดับการเรียง: ${direction === 'asc' ? 'น้อยไปมาก' : 'มากไปน้อย'} (กดเพื่อสลับ)`}
              >
                {direction === 'asc' ? (
                  <ArrowUpNarrowWide className="size-4" aria-hidden="true" />
                ) : (
                  <ArrowDownWideNarrow className="size-4" aria-hidden="true" />
                )}
                {direction === 'asc' ? 'น้อยไปมาก' : 'มากไปน้อย'}
              </button>
            </div>

            <details className="text-sm text-muted-foreground">
              <summary className="w-fit cursor-pointer rounded-full font-medium hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                วิธีค้นหา
              </summary>
              <dl className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
                {SEARCH_EXAMPLES.map((example) => (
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
            <span className="sr-only">กำลังโหลดการ์ด…</span>
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : data.rows.length === 0 ? (
          <div className={`${panelClass} mt-8 text-center`}>
            <h2 className="font-display text-2xl font-bold tracking-tight">ยังไม่มีการ์ด</h2>
            <p className="mt-2 text-muted-foreground">
              สร้างสำรับแล้วเพิ่มการ์ด หรือเลือกจากสำรับพร้อมใช้งาน
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/app" className={primaryButton}>
                ไปที่สำรับการ์ด
              </Link>
              <Link to="/app/starter-decks" className={secondaryButton}>
                สำรับพร้อมใช้งาน
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="sticky top-0 z-10 -mx-2 mt-3 flex flex-col gap-2 bg-background/95 px-2 py-2 backdrop-blur sm:mt-6 sm:gap-3 sm:py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-foreground">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = selectedRows.length > 0 && !allSelected
                    }}
                    onChange={toggleAll}
                    disabled={results.length === 0}
                  />
                  เลือกทั้งหมด
                </label>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {selectedRows.length > 0
                    ? `เลือก ${selectedRows.length} จาก ${results.length} การ์ด`
                    : `พบ ${results.length} การ์ด`}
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
                  ไม่พบการ์ดที่ตรงกับการค้นหา
                </h2>
                {hasFilters && (
                  <button
                    type="button"
                    className={`${secondaryButton} mt-6`}
                    onClick={() => update({ q: null, deck: null, status: null })}
                  >
                    <X className="size-4" aria-hidden="true" />
                    ล้างการค้นหา
                  </button>
                )}
              </div>
            ) : (
              <>
                <ul className="mt-2 flex flex-col gap-3" aria-label="รายการการ์ด">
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
                    แสดงเพิ่ม ({results.length - shownCount} การ์ด)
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

const STATE_PILLS: Record<CardState, { label: string; className: string }> = {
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
}

function cardKind(row: BrowseRow): string {
  switch (row.note.type) {
    case 'basic':
      return 'พื้นฐาน'
    case 'basic-reversed':
      return row.card.ordinal === 1 ? 'ไป-กลับ · ขากลับ' : 'ไป-กลับ · ขาไป'
    case 'cloze':
      return `เติมคำ · ช่องที่ ${row.card.ordinal}`
  }
}

function dueLabel(card: Card, now: number): string | null {
  if (card.state === CardState.New) return null
  const today = learningDayStart(now, DEFAULT_ROLLOVER_HOUR)
  const dueDay = learningDayStart(card.due, DEFAULT_ROLLOVER_HOUR)
  const days = Math.round((dueDay - today) / DAY_MS)
  if (days < 0) return `เลยกำหนด ${-days} วัน`
  if (days === 0) return card.due <= now ? 'ถึงกำหนดแล้ว' : 'ถึงกำหนดวันนี้'
  if (days === 1) return 'ถึงกำหนดพรุ่งนี้'
  return `ถึงกำหนดอีก ${days} วัน`
}

const dateFormat = new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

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
  const { card, note, deck } = row
  const { question, answer } = useMemo(() => cardPreview(note, card), [note, card])
  const state = STATE_PILLS[card.state]
  const due = dueLabel(card, now)
  const isNew = card.state === CardState.New

  return (
    <li
      aria-label={question}
      className={cn(
        'flex items-start gap-3 rounded-2xl border bg-card px-3.5 py-3 sm:px-5 sm:py-4',
        selected ? 'border-ring' : 'border-border',
      )}
    >
      <input
        type="checkbox"
        className="mt-1 size-4 shrink-0 accent-primary"
        checked={selected}
        onChange={onToggle}
        aria-label={`เลือกการ์ด ${question}`}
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
              พักไว้
            </span>
          )}
          <span className="font-medium text-foreground">
            {displayDeckName(deck.name)}
          </span>
          <span>{cardKind(row)}</span>
          {due && <span title={dateFormat.format(card.due)}>{due}</span>}
          {!isNew && card.scheduledDays > 0 && (
            <span>ระยะห่าง {formatInterval(card.scheduledDays * DAY_MS)}</span>
          )}
          {!isNew && <span>ความยาก {card.difficulty.toFixed(1)}/10</span>}
          {card.lapses > 0 && <span>ลืม {card.lapses} ครั้ง</span>}
          {note.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTag(tag)}
              className="rounded-full border border-border px-2 py-0.5 font-mono transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              aria-label={`ค้นหาแท็ก ${tag}`}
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
          aria-label={`ข้อมูล การ์ด ${question}`}
        >
          <Info className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">ข้อมูล</span>
        </button>
        <Link
          to={`/app/decks/${deck.id}?edit=${note.id}`}
          className={ghostButton}
          aria-label={`แก้ไข โน้ต ${question}`}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">แก้ไข</span>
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
      ? `${noteIds.length} โน้ต (รวม ${noteCardCount} การ์ด)`
      : `${noteIds.length} โน้ต`

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const suspend = (suspended: boolean) =>
    run(async () => {
      const count = await setCardsSuspended(cardIds, suspended)
      toast.success(
        suspended ? `พักการ์ด ${count} ใบแล้ว` : `เลิกพักการ์ด ${count} ใบแล้ว`,
        suspended ? 'การ์ดที่พักไว้จะไม่ขึ้นมาให้ทบทวน' : undefined,
      )
    })

  const handleMove = (event: FormEvent) => {
    event.preventDefault()
    const target = decks.find((item) => item.id === targetDeckId)
    if (!target) return
    void run(async () => {
      const count = await moveNotes(noteIds, target.id)
      toast.success(`ย้าย ${count} โน้ตไปที่ "${target.name}" แล้ว`)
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
      toast.success(remove ? `ลบแท็กออกจาก ${count} โน้ตแล้ว` : `เพิ่มแท็กให้ ${count} โน้ตแล้ว`)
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
      toast.info(`ลบ ${count} โน้ตแล้ว`, undefined, {
        action: {
          label: 'เลิกทำ',
          onClick: async () => {
            const restored = await restoreNotes(noteIds, deletedAt)
            if (restored > 0) toast.success(`กู้คืน ${restored} โน้ตแล้ว`)
          },
        },
      })
    })

  const bulkBtn = cn(ghostButton, 'px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 sm:text-sm')

  return (
    <fieldset
      aria-label="จัดการการ์ดที่เลือก"
      className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-card p-2 sm:gap-3 sm:p-3"
    >
      <div className="flex flex-wrap gap-1 sm:gap-1.5">
        <button
          type="button"
          className={bulkBtn}
          disabled={busy || !canSuspend}
          onClick={() => void suspend(true)}
        >
          <Pause className="size-3.5" aria-hidden="true" />
          พักการ์ด
        </button>
        <button
          type="button"
          className={bulkBtn}
          disabled={busy || !canUnsuspend}
          onClick={() => void suspend(false)}
        >
          <Play className="size-3.5" aria-hidden="true" />
          เลิกพัก
        </button>
        <button
          type="button"
          className={cn(bulkBtn, mode === 'move' && 'bg-secondary text-foreground')}
          aria-expanded={mode === 'move'}
          onClick={() => setMode(mode === 'move' ? 'idle' : 'move')}
        >
          <FolderInput className="size-3.5" aria-hidden="true" />
          ย้ายสำรับ
        </button>
        <button
          type="button"
          className={cn(bulkBtn, mode === 'tags' && 'bg-secondary text-foreground')}
          aria-expanded={mode === 'tags'}
          onClick={() => setMode(mode === 'tags' ? 'idle' : 'tags')}
        >
          <Tags className="size-3.5" aria-hidden="true" />
          แท็ก
        </button>
        <button
          type="button"
          className={cn(bulkBtn, mode === 'delete' && 'bg-secondary text-foreground')}
          aria-expanded={mode === 'delete'}
          onClick={() => setMode(mode === 'delete' ? 'idle' : 'delete')}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          ลบ
        </button>
      </div>

      {mode === 'move' && (
        <form onSubmit={handleMove} className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label htmlFor={moveId} className={labelClass}>
              ย้าย {noteScope} ไปที่สำรับ
            </label>
            <select
              id={moveId}
              className={fieldClass}
              value={targetDeckId}
              onChange={(event) => setTargetDeckId(event.target.value)}
              required
            >
              <option value="" disabled>
                เลือกสำรับ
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
            ย้าย
          </button>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setMode('idle')}
          >
            ยกเลิก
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
              แท็กของ {noteScope} (คั่นด้วยช่องว่าง)
            </label>
            <input
              id={tagsId}
              className={fieldClass}
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              placeholder="เช่น verb n5"
              autoComplete="off"
            />
          </div>
          <button
            type="submit"
            className={primaryButton}
            disabled={busy || parseTags(tagInput).length === 0}
          >
            เพิ่มแท็ก
          </button>
          <button
            type="button"
            className={secondaryButton}
            disabled={busy || parseTags(tagInput).length === 0}
            onClick={() => handleTags(true)}
          >
            ลบแท็ก
          </button>
        </form>
      )}

      {mode === 'delete' && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-2 text-sm text-foreground">
            ลบ {noteScope}? การ์ดทุกใบของโน้ตเหล่านี้จะถูกลบด้วย
          </p>
          <button
            type="button"
            className={dangerButton}
            disabled={busy}
            onClick={() => void handleDelete()}
          >
            ยืนยันลบ
          </button>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setMode('idle')}
          >
            ยกเลิก
          </button>
        </div>
      )}
    </fieldset>
  )
}
