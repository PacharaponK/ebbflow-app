import type { Deck } from '@/db/types'
import { labelClass } from '@/features/app-shell/styles'
import { displayDeckName } from '@/lib/deck-tree'
import { useT } from '@/lib/i18n'
import { selectedGroups } from './study-data'

export function DeckPicker({
  decks,
  selected,
  onChange,
}: {
  decks: Deck[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const { t } = useT()
  const covered = new Set(
    selectedGroups(decks, selected).flatMap((group) => group.ids.slice(1)),
  )
  return (
    <fieldset className="min-w-0">
      <legend className={labelClass}>
        {t('สำรับที่จะเรียน (รวมสำรับย่อย)', 'Decks to study (includes subdecks)')}
      </legend>
      <div className="mt-2 max-h-48 overflow-auto rounded-xl border px-3">
        {decks.map((deck) => (
          <label
            key={deck.id}
            className="flex min-h-11 items-center gap-3 py-1 text-sm has-disabled:text-muted-foreground"
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              disabled={covered.has(deck.id)}
              checked={covered.has(deck.id) || selected.includes(deck.id)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...selected, deck.id]
                    : selected.filter((id) => id !== deck.id),
                )
              }
            />
            <span className="wrap-anywhere">{displayDeckName(deck.name)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
