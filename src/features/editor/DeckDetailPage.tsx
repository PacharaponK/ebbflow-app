import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Pencil, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Seo } from '@/components/Seo'
import { deleteNote } from '@/db/repositories'
import type { Note } from '@/db/types'
import {
  dangerButton,
  ghostButton,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { DueCounts } from '@/features/decks/DueCounts'
import { useNow } from '@/lib/use-now'
import { loadDeckDetail } from './deck-detail-data'
import { NoteEditor } from './NoteEditor'

export function DeckDetailPage() {
  const { deckId = '' } = useParams()
  const now = useNow()
  const detail = useLiveQuery(() => loadDeckDetail(deckId, now), [deckId, now])
  const [editing, setEditing] = useState<Note | null>(null)

  const deck = detail?.summary.deck

  return (
    <>
      <Seo
        title={deck ? `${deck.name} · จัดการการ์ด` : 'จัดการการ์ด'}
        description="เพิ่มและแก้ไขการ์ดในสำรับ Ebbflow"
        noindex
      />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link to="/app" className={`${ghostButton} -ml-3 self-start`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          สำรับการ์ด
        </Link>

        {detail === undefined ? (
          <p className="mt-6 text-sm text-muted-foreground" aria-busy="true">
            กำลังโหลด…
          </p>
        ) : detail === null ? (
          <div className={`${panelClass} mt-6`}>
            <h1 className="font-display text-3xl font-bold tracking-tight">ไม่พบสำรับนี้</h1>
            <p className="mt-2 text-muted-foreground">สำรับอาจถูกลบไปแล้ว</p>
            <Link to="/app" className={`${primaryButton} mt-6`}>
              กลับไปที่สำรับการ์ด
            </Link>
          </div>
        ) : (
          <>
            <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                  จัดการการ์ด · ทั้งหมด {detail.summary.totalCards} การ์ด
                </p>
                <h1 className="mt-1 font-display text-4xl leading-[1.16] font-bold tracking-tight break-words">
                  {detail.summary.deck.name}
                </h1>
                <DueCounts counts={detail.summary.counts} className="mt-3" />
              </div>
              <Link
                to={`/app/decks/${detail.summary.deck.id}/review`}
                className={primaryButton}
              >
                <Play className="size-4" aria-hidden="true" />
                เริ่มทบทวน
              </Link>
            </header>

            <div className="mt-8">
              <NoteEditor
                key={editing?.id ?? 'new'}
                deckId={detail.summary.deck.id}
                note={editing}
                onDone={() => setEditing(null)}
              />
            </div>

            <h2 className="mt-10 font-display text-2xl font-bold tracking-tight">
              โน้ตในสำรับ ({detail.notes.length})
            </h2>
            {detail.notes.length === 0 ? (
              <p className="mt-3 text-muted-foreground">
                ยังไม่มีการ์ด เพิ่มการ์ดแรกได้จากฟอร์มด้านบน
              </p>
            ) : (
              <ul className="mt-4 flex flex-col gap-3" aria-label="รายการโน้ต">
                {detail.notes.map((note) => (
                  <NoteRow
                    key={note.id}
                    note={note}
                    isEditing={editing?.id === note.id}
                    onEdit={() => setEditing(note)}
                    onDeleted={() => {
                      if (editing?.id === note.id) setEditing(null)
                    }}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </>
  )
}

function NoteRow({
  note,
  isEditing,
  onEdit,
  onDeleted,
}: {
  note: Note
  isEditing: boolean
  onEdit: () => void
  onDeleted: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const front = note.fields.Front ?? ''

  async function handleDelete() {
    await deleteNote(note.id)
    onDeleted()
  }

  return (
    <li
      className={`rounded-2xl border bg-card px-5 py-4 ${isEditing ? 'border-ring' : 'border-border'}`}
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-4">
          <p className="line-clamp-3 font-medium break-words whitespace-pre-wrap text-foreground">
            {front}
          </p>
          <p className="line-clamp-3 break-words whitespace-pre-wrap text-muted-foreground">
            {note.fields.Back}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
          {note.type === 'basic-reversed' ? 'ไป-กลับ' : 'พื้นฐาน'}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
        {confirming ? (
          <>
            <span className="mr-2 text-sm text-foreground">ลบโน้ตนี้?</span>
            <button type="button" className={dangerButton} onClick={handleDelete}>
              ยืนยันลบ
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setConfirming(false)}
            >
              ยกเลิก
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={ghostButton}
              onClick={onEdit}
              aria-label={`แก้ไขโน้ต ${front}`}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              แก้ไข
            </button>
            <button
              type="button"
              className={ghostButton}
              onClick={() => setConfirming(true)}
              aria-label={`ลบโน้ต ${front}`}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              ลบ
            </button>
          </>
        )}
      </div>
    </li>
  )
}
