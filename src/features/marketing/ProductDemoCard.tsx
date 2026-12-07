import { useState, type FormEvent } from 'react'
import { ArrowUp, Check, RotateCcw, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

type DemoMode = 'studio' | 'review'

interface SuggestionItem {
  id: string
  category: string
  badgeClass: string
  prompt: string
  front: string
  back: string
  interval: string
  stability: string
}

const FIRST_SUGGESTION: SuggestionItem = {
  id: 'medicine',
  category: 'MEDICINE',
  badgeClass: 'bg-[#A78BFA]/20 text-[#5B35B8]',
  prompt: 'Cranial nerves & foramen exits — cloze deck',
  front: 'CN VII (Facial nerve) exits the skull via the {{c1::stylomastoid foramen}}.',
  back: 'Stylomastoid foramen — carries motor fibres to muscles of facial expression.',
  interval: '4 days',
  stability: '4.1d',
}

const SUGGESTIONS: readonly SuggestionItem[] = [
  FIRST_SUGGESTION,
  {
    id: 'languages',
    category: 'LANGUAGES',
    badgeClass: 'bg-[#F06CA8]/20 text-[#9D225C]',
    prompt: 'Japanese JLPT N3 kanji with pitch accent',
    front: '記憶 (きおく) · [0] — What does it mean?',
    back: 'Memory, recollection — flat (heiban) pitch accent.',
    interval: '6 days',
    stability: '6.2d',
  },
  {
    id: 'cs',
    category: 'COMPUTER SCIENCE',
    badgeClass: 'bg-[#F5A63B]/20 text-[#9A5706]',
    prompt: 'Graph algorithms & Big-O bounds',
    front: 'Time complexity of Dijkstra with a binary heap?',
    back: 'O((V + E) log V) for non-negative edge weights.',
    interval: '9 days',
    stability: '9.4d',
  },
]

const ALT_FORMATS = [
  {
    label: 'Import .apkg',
    prompt: 'Import existing Anki .apkg deck with review logs',
    front: 'Preserved history: 1,420 cards mapped directly onto FSRS-6 stability.',
    back: 'No streak lost — due dates recalculate immediately at 90% target recall.',
    interval: 'Ready',
  },
  {
    label: 'Import CSV',
    prompt: 'Deck from CSV: front, back, tags',
    front: 'Front, back and tags parsed cleanly in your browser.',
    back: 'Zero uploads: everything is written straight to IndexedDB.',
    interval: 'Instant',
  },
  {
    label: 'LaTeX & cloze',
    prompt: 'Bayes theorem with LaTeX maths & cloze deletions',
    front: 'P(A | B) = {{c1::P(B | A) · P(A) / P(B)}}',
    back: 'Rendered crisp offline with full cloze and reversed card support.',
    interval: '5 days',
  },
] as const

interface ReviewCard {
  id: string
  deck: string
  tag: string
  prompt: string
  answer: string
  stability: string
  recall: string
  ratings: { label: string; next: string; stabilityAfter: string }[]
}

const FIRST_REVIEW_CARD: ReviewCard = {
  id: 'ebbinghaus',
  deck: 'Memory Science',
  tag: 'FSRS-6',
  prompt: 'In FSRS, what does a card’s stability (S) measure in days?',
  answer:
    'The interval over which retrievability decays from 100% down to 90% after a review.',
  stability: '14.0d',
  recall: '90%',
  ratings: [
    { label: 'Again', next: '10m', stabilityAfter: '2.1d' },
    { label: 'Hard', next: '8d', stabilityAfter: '19.4d' },
    { label: 'Good', next: '18d', stabilityAfter: '29.2d' },
    { label: 'Easy', next: '34d', stabilityAfter: '45.0d' },
  ],
}

const REVIEW_CARDS: readonly ReviewCard[] = [
  FIRST_REVIEW_CARD,
  {
    id: 'kanji',
    deck: 'JLPT N3 Core',
    tag: 'LANGUAGES',
    prompt: '復習 (ふくしゅう) — recall meaning & reading',
    answer: 'Review (of learned material) · fu-ku-shuu [0].',
    stability: '6.5d',
    recall: '91%',
    ratings: [
      { label: 'Again', next: '10m', stabilityAfter: '1.4d' },
      { label: 'Hard', next: '4d', stabilityAfter: '9.1d' },
      { label: 'Good', next: '9d', stabilityAfter: '14.8d' },
      { label: 'Easy', next: '16d', stabilityAfter: '23.0d' },
    ],
  },
  {
    id: 'anatomy',
    deck: 'Neuroanatomy',
    tag: 'MEDICINE',
    prompt: 'Which structure separates the anterior and middle cranial fossae?',
    answer: 'The lesser wings of the sphenoid bone (sphenoidal ridge).',
    stability: '21.3d',
    recall: '89%',
    ratings: [
      { label: 'Again', next: '15m', stabilityAfter: '3.2d' },
      { label: 'Hard', next: '12d', stabilityAfter: '27.5d' },
      { label: 'Good', next: '26d', stabilityAfter: '41.0d' },
      { label: 'Easy', next: '48d', stabilityAfter: '62.4d' },
    ],
  },
]

export function ProductDemoCard() {
  const [mode, setMode] = useState<DemoMode>('studio')
  const [inputValue, setInputValue] = useState('')
  const [selectedCard, setSelectedCard] = useState<{
    category: string
    front: string
    back: string
    interval: string
  }>({
    category: FIRST_SUGGESTION.category,
    front: FIRST_SUGGESTION.front,
    back: FIRST_SUGGESTION.back,
    interval: FIRST_SUGGESTION.interval,
  })

  const [reviewIndex, setReviewIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [lastRated, setLastRated] = useState<string | null>(null)

  const currentReview = REVIEW_CARDS[reviewIndex] ?? FIRST_REVIEW_CARD

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = inputValue.trim()
    if (!trimmed) return
    setSelectedCard({
      category: 'NEW CARD',
      front: trimmed,
      back: 'Scheduled automatically by FSRS-6 at your 90% target retention.',
      interval: '3 days',
    })
  }

  function handleSuggestionClick(item: SuggestionItem) {
    setInputValue(item.prompt)
    setSelectedCard({
      category: item.category,
      front: item.front,
      back: item.back,
      interval: item.interval,
    })
  }

  function handleRate(ratingLabel: string, nextInterval: string) {
    setLastRated(`${ratingLabel} -> ${nextInterval}`)
    setRevealed(false)
    setReviewIndex((prev) => (prev + 1) % REVIEW_CARDS.length)
  }

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <div className="rounded-[24px] border border-border bg-card p-6 transition-all duration-200 sm:p-10">
        {mode === 'studio' ? (
          <div className="flex flex-col items-center">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              Interactive preview
            </p>
            <h2 className="mt-2 text-center font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              What do you want to remember?
            </h2>

            <form onSubmit={handleSubmit} className="mt-6 w-full max-w-2xl">
              <label htmlFor="ebbflow-demo-prompt" className="sr-only">
                Draft a flashcard prompt or topic
              </label>
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-3 transition-colors focus-within:border-foreground/40 sm:flex-row sm:items-center sm:pl-5">
                <input
                  id="ebbflow-demo-prompt"
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Write a card, paste notes, or pick a deck below..."
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-ink-faint sm:text-base"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <span>Preview card</span>
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Live card preview strip */}
            <div className="mt-4 flex w-full max-w-2xl flex-col justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold tracking-[0.12em] text-kage-blue uppercase">
                    {selectedCard.category}
                  </span>
                  <span className="text-xs text-ink-faint">·</span>
                  <span className="text-xs text-muted-foreground">
                    First Good interval: {selectedCard.interval}
                  </span>
                </div>
                <p className="mt-1 truncate text-sm font-medium text-foreground">
                  {selectedCard.front}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {selectedCard.back}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground sm:self-center">
                <Sparkles className="size-3.5" aria-hidden="true" />
                90% target
              </span>
            </div>

            {/* Three suggested prompt mini-cards */}
            <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
              {SUGGESTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSuggestionClick(item)}
                  className="group flex flex-col items-start gap-2.5 rounded-2xl border border-border bg-card p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/30"
                >
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.1em] uppercase',
                      item.badgeClass,
                    )}
                  >
                    {item.category}
                  </span>
                  <span className="text-sm leading-snug font-medium text-foreground">
                    {item.prompt}
                  </span>
                  <span className="mt-auto text-xs text-muted-foreground">
                    Initial stability {item.stability}
                  </span>
                </button>
              ))}
            </div>

            {/* Footnote row offering alternate modes */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-border pt-5 text-xs text-muted-foreground">
              <span>Or bring your own workflow:</span>
              {ALT_FORMATS.map((alt) => (
                <button
                  key={alt.label}
                  type="button"
                  onClick={() => {
                    setInputValue(alt.prompt)
                    setSelectedCard({
                      category: alt.label.toUpperCase(),
                      front: alt.front,
                      back: alt.back,
                      interval: alt.interval,
                    })
                  }}
                  className="rounded-full bg-[#FAF7F2] px-3 py-1 font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  {alt.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-2xl flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div className="flex items-center gap-2.5">
                <span className="rounded-full bg-[#A78BFA]/20 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.1em] text-[#5B35B8] uppercase">
                  {currentReview.tag}
                </span>
                <span className="text-sm font-medium text-foreground">
                  {currentReview.deck}
                </span>
                <span className="text-xs text-muted-foreground">
                  Card {reviewIndex + 1} of {REVIEW_CARDS.length}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="rounded-full border border-border px-2.5 py-1 text-foreground">
                  S {currentReview.stability}
                </span>
                <span className="rounded-full bg-[#35C98E]/15 px-2.5 py-1 text-[#19724B]">
                  R {currentReview.recall}
                </span>
              </div>
            </div>

            <div className="py-8 text-center sm:py-10">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Prompt
              </p>
              <p className="mx-auto mt-3 max-w-lg font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {currentReview.prompt}
              </p>

              {revealed ? (
                <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-border bg-[#FAF7F2] px-5 py-4">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                    Answer
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground sm:text-base">
                    {currentReview.answer}
                  </p>
                </div>
              ) : (
                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Reveal answer
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-border pt-5">
              {revealed ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {currentReview.ratings.map((rating) => (
                    <button
                      key={rating.label}
                      type="button"
                      onClick={() => handleRate(rating.label, rating.next)}
                      className="flex flex-col items-center rounded-2xl border border-border bg-[#FAF7F2] px-3 py-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:bg-secondary"
                    >
                      <span className="text-sm font-semibold text-foreground">
                        {rating.label}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {rating.next} · S→{rating.stabilityAfter}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {lastRated ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#2FA96B]">
                        <Check className="size-3.5" aria-hidden="true" />
                        Scheduled previous card ({lastRated})
                      </span>
                    ) : (
                      'Recall the answer, then rate how hard it felt.'
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewIndex(0)
                      setRevealed(false)
                      setLastRated(null)
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-foreground transition-colors hover:bg-secondary"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    Reset demo
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Two-option pill toggle directly below the card */}
      <div className="mt-5 flex justify-center">
        <fieldset
          aria-label="Preview mode"
          className="relative grid w-[310px] min-w-0 grid-cols-2 rounded-full border border-border bg-card p-1"
        >
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-primary transition-transform duration-200 ease-out',
              mode === 'review' && 'translate-x-full',
            )}
          />
          <button
            type="button"
            aria-pressed={mode === 'studio'}
            onClick={() => setMode('studio')}
            className={cn(
              'relative z-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm',
              mode === 'studio' ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            Card studio
          </button>
          <button
            type="button"
            aria-pressed={mode === 'review'}
            onClick={() => setMode('review')}
            className={cn(
              'relative z-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm',
              mode === 'review' ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            Review session
          </button>
        </fieldset>
      </div>
    </div>
  )
}
