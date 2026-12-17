import { useLiveQuery } from 'dexie-react-hooks'
import { Upload } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { db } from '@/db/db'
import {
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
} from '@/features/app-shell/styles'
import { requestPersistentStorage } from '@/lib/backup'
import { displayDeckName } from '@/lib/deck-tree'
import { writeBundle } from '@/lib/import/collection'
import {
  type ColumnRole,
  type CsvNoteType,
  type DelimitedFile,
  existingFronts,
  guessNoteType,
  guessRoles,
  looksLikeHeader,
  parseDelimited,
  planCsvImport,
} from '@/lib/import/csv'
import { toast } from '@/lib/toast'
import { FilePicker } from './FilePicker'
import { describeResult, errorMessage } from './import-text'

const PREVIEW_ROWS = 5

const NOTE_TYPES: { value: CsvNoteType; label: string }[] = [
  { value: 'basic', label: 'พื้นฐาน' },
  { value: 'basic-reversed', label: 'พื้นฐาน + กลับด้าน' },
  { value: 'cloze', label: 'เติมคำ' },
]

function roleLabels(noteType: CsvNoteType): Record<ColumnRole, string> {
  return noteType === 'cloze'
    ? {
        front: 'ข้อความ',
        back: 'ข้อมูลเพิ่มเติม',
        tags: 'แท็ก',
        deck: 'สำรับ',
        skip: 'ไม่ใช้',
      }
    : { front: 'ด้านหน้า', back: 'ด้านหลัง', tags: 'แท็ก', deck: 'สำรับ', skip: 'ไม่ใช้' }
}

interface Loaded {
  fileName: string
  file: DelimitedFile
}

const stem = (name: string) => name.replace(/\.[^.]+$/, '').trim() || 'นำเข้า'

/** Import notes from a CSV or tab-separated file, with a choice of what each column is. */
export function CsvImportSection() {
  const headingId = useId()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [roles, setRoles] = useState<ColumnRole[]>([])
  const [skipFirstRow, setSkipFirstRow] = useState(false)
  const [noteType, setNoteType] = useState<CsvNoteType>('basic')
  const [deckName, setDeckName] = useState('')
  const [busy, setBusy] = useState(false)

  const stored = useLiveQuery(async () => {
    const [decks, notes] = await Promise.all([db.decks.toArray(), db.notes.toArray()])
    const live = decks.filter((deck) => deck.deletedAt === undefined)
    return {
      decks: live,
      names: new Map(live.map((deck) => [deck.id, deck.name])),
      notes,
    }
  }, [])

  const plan = useMemo(() => {
    if (!loaded || !stored) return null
    try {
      return {
        ok: planCsvImport(loaded.file, {
          roles,
          skipFirstRow,
          noteType,
          deckName,
          existing: existingFronts(stored.notes, stored.names),
        }),
      }
    } catch (err) {
      return { error: errorMessage(err) }
    }
  }, [loaded, stored, roles, skipFirstRow, noteType, deckName])

  async function handlePick(picked: File) {
    try {
      const file = parseDelimited(await picked.text())
      const header = looksLikeHeader(file.rows[0] ?? []) ? file.rows[0]! : null
      const guessed = guessRoles(file, header)
      setLoaded({ fileName: picked.name, file })
      setRoles(guessed)
      setSkipFirstRow(header !== null)
      setNoteType(
        guessNoteType(file.rows.slice(header ? 1 : 0), guessed.indexOf('front')),
      )
      setDeckName(stem(picked.name))
    } catch (err) {
      setLoaded(null)
      toast.error(errorMessage(err))
    }
  }

  function setRole(index: number, role: ColumnRole) {
    setRoles((current) =>
      current.map((existing, i) => {
        if (i === index) return role
        // Front, back and deck each come from one column only.
        return role !== 'skip' && role !== 'tags' && existing === role ? 'skip' : existing
      }),
    )
  }

  async function handleImport() {
    if (!plan?.ok || plan.ok.noteCount === 0 || busy) return
    setBusy(true)
    try {
      const result = await writeBundle(plan.ok.bundle)
      void requestPersistentStorage()
      const firstDeck = plan.ok.bundle.decks[0]
      const target = firstDeck ? result.deckIds.get(firstDeck.id) : undefined
      setLoaded(null)
      toast.success(`นำเข้า ${plan.ok.noteCount} โน้ตแล้ว`, describeResult(result), {
        durationMs: 10_000,
        ...(target && {
          action: { label: 'เปิดสำรับ', onClick: () => navigate(`/app/decks/${target}`) },
        }),
      })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const labels = roleLabels(noteType)
  const rows = loaded ? loaded.file.rows : []
  const width = Math.max(0, ...rows.map((row) => row.length))
  const previewRows = rows.slice(
    skipFirstRow ? 1 : 0,
    (skipFirstRow ? 1 : 0) + PREVIEW_ROWS,
  )
  const ok = plan && 'ok' in plan ? plan.ok : null

  return (
    <section aria-labelledby={headingId} className={panelClass}>
      <h2 id={headingId} className="font-display text-2xl font-bold tracking-tight">
        นำเข้าจากไฟล์ CSV
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        ไฟล์ตาราง (.csv) หรือไฟล์ข้อความที่แยกคอลัมน์ด้วยแท็บ หนึ่งแถวคือหนึ่งโน้ต ส่งออกได้จาก Excel,
        Google Sheets, Quizlet และ Anki
      </p>
      <div className="mt-5">
        <FilePicker
          label="เลือกไฟล์ CSV"
          accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
          disabled={busy}
          onPick={(picked) => void handlePick(picked)}
        />
      </div>

      {loaded && (
        <div className="mt-5 flex flex-col gap-5 rounded-2xl border border-border bg-background/60 p-4 sm:p-5">
          <p className="font-semibold break-all">
            {loaded.fileName}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {rows.length - (skipFirstRow ? 1 : 0)} แถว
            </span>
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>ชนิดโน้ต</span>
              <select
                className={fieldClass}
                value={noteType}
                onChange={(event) => setNoteType(event.target.value as CsvNoteType)}
              >
                {NOTE_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${headingId}-deck`} className={labelClass}>
                เพิ่มลงในสำรับ
              </label>
              <input
                id={`${headingId}-deck`}
                className={fieldClass}
                value={deckName}
                onChange={(event) => setDeckName(event.target.value)}
                list={`${headingId}-decks`}
                aria-describedby={`${headingId}-deck-hint`}
              />
              <datalist id={`${headingId}-decks`}>
                {(stored?.decks ?? []).map((deck) => (
                  <option key={deck.id} value={deck.name}>
                    {displayDeckName(deck.name)}
                  </option>
                ))}
              </datalist>
              <span
                id={`${headingId}-deck-hint`}
                className="text-xs text-muted-foreground"
              >
                ถ้ามีสำรับชื่อนี้อยู่แล้ว การ์ดจะถูกเพิ่มเข้าไปในสำรับนั้น ใช้ :: เพื่อสร้างสำรับย่อย
              </span>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={skipFirstRow}
              onChange={(event) => setSkipFirstRow(event.target.checked)}
              className="size-4 accent-primary"
            />
            แถวแรกเป็นชื่อคอลัมน์ (ไม่นำเข้า)
          </label>

          <div>
            <p className={labelClass} id={`${headingId}-columns`}>
              แต่ละคอลัมน์คืออะไร
            </p>
            <div className="mt-2 overflow-x-auto rounded-2xl border border-border">
              <table
                className="w-full min-w-max text-left text-sm"
                aria-labelledby={`${headingId}-columns`}
              >
                <thead className="bg-secondary/60">
                  <tr>
                    {Array.from({ length: width }, (_, index) => (
                      <th key={index} scope="col" className="p-2 font-normal">
                        <label className="sr-only" htmlFor={`${headingId}-col-${index}`}>
                          คอลัมน์ที่ {index + 1}
                        </label>
                        <select
                          id={`${headingId}-col-${index}`}
                          className="w-full rounded-xl border border-input bg-card px-2 py-1.5 text-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none"
                          value={roles[index] ?? 'skip'}
                          onChange={(event) =>
                            setRole(index, event.target.value as ColumnRole)
                          }
                        >
                          {(Object.keys(labels) as ColumnRole[]).map((role) => (
                            <option key={role} value={role}>
                              {labels[role]}
                            </option>
                          ))}
                        </select>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-t border-border">
                      {Array.from({ length: width }, (_, index) => (
                        <td
                          key={index}
                          className={
                            roles[index] === 'skip'
                              ? 'max-w-56 truncate p-2 text-ink-faint'
                              : 'max-w-56 truncate p-2'
                          }
                        >
                          {row[index] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div aria-live="polite" className="text-sm">
            {plan && 'error' in plan ? (
              <p className="font-medium text-destructive">{plan.error}</p>
            ) : ok ? (
              <ul className="flex flex-col gap-1">
                <li className="font-semibold">
                  จะเพิ่ม {ok.noteCount} โน้ต ({ok.cardCount} การ์ด)
                </li>
                {ok.duplicates > 0 && (
                  <li className="text-muted-foreground">
                    ข้าม {ok.duplicates} แถวที่มีด้านหน้าซ้ำกับโน้ตที่มีอยู่แล้ว
                  </li>
                )}
                {ok.incomplete.length > 0 && (
                  <li className="text-muted-foreground">
                    ข้าม {ok.incomplete.length} แถวที่ข้อมูลไม่ครบ (แถวที่{' '}
                    {ok.incomplete.slice(0, 5).join(', ')}
                    {ok.incomplete.length > 5 ? ' …' : ''})
                    {noteType === 'cloze' ? ' ข้อความต้องมีคำที่ซ่อนด้วย {{c1::…}}' : ''}
                  </li>
                )}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={primaryButton}
              onClick={() => void handleImport()}
              disabled={busy || !ok || ok.noteCount === 0}
            >
              <Upload className="size-4" aria-hidden="true" />
              {busy ? 'กำลังนำเข้า…' : `นำเข้า ${ok?.noteCount ?? 0} โน้ต`}
            </button>
            <button type="button" className={ghostButton} onClick={() => setLoaded(null)}>
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
