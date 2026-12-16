import { ArrowLeft, Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useId, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Seo } from '@/components/Seo'
import { createDeck, listDecks } from '@/db/repositories'
import {
  fieldClass,
  ghostButton,
  labelClass,
  panelClass,
  primaryButton,
  secondaryButton,
} from '@/features/app-shell/styles'
import { requestPersistentStorage } from '@/lib/backup'
import {
  buildDeckTree,
  DECK_SEPARATOR,
  displayDeckName,
  flattenTree,
} from '@/lib/deck-tree'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง'
}

export function CreateDeckPage() {
  const navigate = useNavigate()
  const nameId = useId()
  const descriptionId = useId()
  const parentId = useId()
  const [params] = useSearchParams()
  const decks = useLiveQuery(() => listDecks(), [])
  const [parent, setParent] = useState(params.get('parent') ?? '')
  const parentDeck = decks?.find((deck) => deck.id === parent)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const fullName = parentDeck ? `${parentDeck.name}${DECK_SEPARATOR}${name}` : name
      const deck = await createDeck({ name: fullName, description })
      void requestPersistentStorage()
      toast.success(`สร้างสำรับ "${displayDeckName(deck.name)}" แล้ว`)
      await navigate(`/app/decks/${deck.id}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Seo title="สร้างสำรับใหม่" description="สร้างสำรับแฟลชการ์ดใหม่ใน Ebbflow" noindex />
      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-10 sm:px-10 sm:py-14">
        <Link to="/app" className={`${ghostButton} -ml-3 self-start`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          สำรับการ์ด
        </Link>

        <div className="mt-4">
          <h1 className="font-display text-4xl leading-[1.16] font-bold tracking-tight text-foreground sm:text-5xl">
            สร้างสำรับใหม่
          </h1>
        </div>

        <form
          onSubmit={handleSubmit}
          aria-label="สร้างสำรับใหม่"
          className={`${panelClass} mt-8 flex flex-col gap-5`}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={nameId} className={labelClass}>
              ชื่อสำรับ
            </label>
            <input
              id={nameId}
              className={fieldClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น คำศัพท์ภาษาญี่ปุ่น"
              maxLength={120}
              required
            />
          </div>

          {decks && decks.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={parentId} className={labelClass}>
                อยู่ในสำรับ (ไม่บังคับ)
              </label>
              <select
                id={parentId}
                className={fieldClass}
                value={parentDeck ? parent : ''}
                onChange={(e) => setParent(e.target.value)}
              >
                <option value="">ไม่มี (สำรับหลัก)</option>
                {flattenTree(buildDeckTree(decks)).map((node) => (
                  <option key={node.deck.id} value={node.deck.id}>
                    {displayDeckName(node.deck.name)}
                  </option>
                ))}
              </select>
              <p className="text-sm text-muted-foreground">
                เลือกสำรับหลักเพื่อจัดกลุ่ม เช่น สำรับ “ญี่ปุ่น” ไว้ใน “ภาษา”
                การทบทวนสำรับหลักจะรวมการ์ดของสำรับย่อยด้วย
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor={descriptionId} className={labelClass}>
              คำอธิบาย (ไม่บังคับ)
            </label>
            <textarea
              id={descriptionId}
              className={cn(fieldClass, 'min-h-28 resize-y')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="เช่น รวมคำศัพท์และประโยคตัวอย่างสำหรับการทบทวนประจำวัน"
              maxLength={300}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="submit" className={primaryButton} disabled={saving}>
              <Plus className="size-4" aria-hidden="true" />
              สร้างสำรับ
            </button>
            <Link to="/app" className={secondaryButton}>
              ยกเลิก
            </Link>
          </div>
        </form>

        <div className="mt-6 text-xs text-muted-foreground">
          <Link
            to="/app/starter-decks"
            className="font-medium underline underline-offset-4 transition-colors hover:text-foreground"
          >
            หรือเลือกจากสำรับพร้อมใช้งาน
          </Link>
        </div>
      </section>
    </>
  )
}
