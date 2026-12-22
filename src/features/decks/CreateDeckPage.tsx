import { Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useId, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Seo } from '@/components/Seo'
import { AppPage } from '@/features/app-shell/AppPage'
import { createDeck, listDecks } from '@/db/repositories'
import {
  fieldClass,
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
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { Select } from '@/components/ui/select'

export function CreateDeckPage() {
  const { t } = useT()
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
      const shownName = displayDeckName(deck.name)
      toast.success(t(`สร้างสำรับ "${shownName}" แล้ว`, `Created deck "${shownName}"`))
      await navigate(`/app/decks/${deck.id}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('เกิดข้อผิดพลาด ลองอีกครั้ง', 'Something went wrong. Please try again.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Seo
        title={t('สร้างสำรับใหม่', 'New deck')}
        description={t(
          'สร้างสำรับแฟลชการ์ดใหม่ใน Ebbflow',
          'Create a new flashcard deck in Ebbflow',
        )}
        noindex
      />
      <AppPage title={t('สร้างสำรับใหม่', 'New deck')} back>
        <form
          onSubmit={handleSubmit}
          aria-label={t('สร้างสำรับใหม่', 'New deck')}
          className={`${panelClass} mt-4 flex flex-col gap-5 sm:mt-6`}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={nameId} className={labelClass}>
              {t('ชื่อสำรับ', 'Deck name')}
            </label>
            <input
              id={nameId}
              className={fieldClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('เช่น คำศัพท์ภาษาญี่ปุ่น', 'e.g. Japanese Vocabulary')}
              maxLength={120}
              required
            />
          </div>

          {decks && decks.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={parentId} className={labelClass}>
                {t('อยู่ในสำรับ (ไม่บังคับ)', 'Parent deck (optional)')}
              </label>
              <Select
                id={parentId}
                value={parentDeck ? parent : ''}
                onValueChange={setParent}
                options={[
                  { value: '', label: t('ไม่มี (สำรับหลัก)', 'None (top-level deck)') },
                  ...flattenTree(buildDeckTree(decks)).map((node) => ({
                    value: node.deck.id,
                    label: displayDeckName(node.deck.name),
                  })),
                ]}
              />
              <p className="text-sm text-muted-foreground">
                {t(
                  'เลือกสำรับหลักเพื่อจัดกลุ่ม เช่น สำรับ “ญี่ปุ่น” ไว้ใน “ภาษา” การทบทวนสำรับหลักจะรวมการ์ดของสำรับย่อยด้วย',
                  'Nest this deck inside a parent, e.g. "Japanese" under "Languages". Reviewing a parent deck includes cards from its subdecks.',
                )}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor={descriptionId} className={labelClass}>
              {t('คำอธิบาย (ไม่บังคับ)', 'Description (optional)')}
            </label>
            <textarea
              id={descriptionId}
              className={cn(fieldClass, 'min-h-28 resize-y')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                'เช่น รวมคำศัพท์และประโยคตัวอย่างสำหรับการทบทวนประจำวัน',
                'e.g. Core vocabulary and example sentences for daily review',
              )}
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
              {t('สร้างสำรับ', 'Create deck')}
            </button>
            <Link to="/app" className={secondaryButton}>
              {t('ยกเลิก', 'Cancel')}
            </Link>
          </div>
        </form>

        <div className="mt-6 text-xs text-muted-foreground">
          <Link
            to="/app/starter-decks"
            className="font-medium underline underline-offset-4 transition-colors hover:text-foreground"
          >
            {t('หรือเลือกจากสำรับพร้อมใช้งาน', 'Or choose from starter decks')}
          </Link>
        </div>
      </AppPage>
    </>
  )
}
