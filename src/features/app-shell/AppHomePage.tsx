import { Link } from 'react-router'
import { Seo } from '@/components/Seo'

const STATUS_PILLS = [
  { label: 'FSRS-6 scheduler', pillClass: 'bg-[#A78BFA]/20 text-[#5B35B8]' },
  { label: 'Stored in this browser', pillClass: 'bg-[#35C98E]/20 text-[#19724B]' },
  { label: 'Works offline', pillClass: 'bg-[#F5A63B]/20 text-[#9A5706]' },
] as const

export function AppHomePage() {
  return (
    <>
      <Seo title="Decks" description="Your Ebbflow decks." noindex />
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-6 py-14 sm:px-10 sm:py-20">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          Local-first workspace · IndexedDB
        </p>
        <h1 className="mt-2 font-display text-4xl leading-[1.04] font-bold tracking-tight text-foreground sm:text-5xl">
          Decks
        </h1>

        <div className="mt-8 rounded-[24px] border border-border bg-card p-8 sm:p-10">
          <div className="flex flex-wrap gap-2">
            {STATUS_PILLS.map((pill) => (
              <span
                key={pill.label}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.08em] uppercase ${pill.pillClass}`}
              >
                {pill.label}
              </span>
            ))}
          </div>

          <h2 className="mt-6 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Your flashcard library lives here.
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Decks, cards and FSRS review sessions arrive in Phase 1. Everything you create
            here will be stored locally in this browser, with zero account required.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/how-fsrs-works"
              className="inline-flex items-center justify-center rounded-full bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-[#edd3c1]"
            >
              How FSRS works
            </Link>
            <Link
              to="/"
              className="text-sm font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-kage-blue"
            >
              Back to home
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
