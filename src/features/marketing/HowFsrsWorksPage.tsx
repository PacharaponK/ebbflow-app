import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { FSRS6_DEFAULT_WEIGHTS } from 'ts-fsrs/models/fsrs-6'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/button'
import { DEFAULT_DECAY, intervalForRetention } from '@/lib/memory'
import { articleSchema, breadcrumbSchema } from '@/lib/structured-data'
import { ForgettingCurveChart } from './ForgettingCurveChart'

const PATH = '/how-fsrs-works'
const PUBLISHED = '2026-12-07'
const MODIFIED = '2026-12-07'
const TITLE = 'How FSRS works: the memory model behind modern spaced repetition'
const DESCRIPTION =
  'A plain-English guide to FSRS, the Free Spaced Repetition Scheduler: the forgetting curve, the difficulty, stability and retrievability of each memory, how reviews update them, and how to choose your desired retention.'
const OG_IMAGE = {
  path: '/og/how-fsrs-works.png',
  alt: 'How FSRS works: difficulty, stability and retrievability explained.',
  width: 1200,
  height: 630,
}

const SECTIONS = [
  { id: 'forgetting-curve', title: 'The forgetting curve' },
  { id: 'three-numbers', title: 'Three numbers per card' },
  { id: 'reviews', title: 'What a review changes' },
  { id: 'desired-retention', title: 'Choosing your desired retention' },
  { id: 'personalised', title: 'Personalised parameters' },
  { id: 'versions', title: 'FSRS-6 and FSRS-7' },
  { id: 'further-reading', title: 'Further reading' },
] as const

const RATINGS = ['Again', 'Hard', 'Good', 'Easy'] as const
const EXAMPLE_STABILITY = 10
const RETENTION_ROWS = [0.8, 0.85, 0.9, 0.95, 0.97]

function formatDays(days: number): string {
  if (days < 1) return `${Math.round(days * 24)} hours`
  const rounded = days < 10 ? Math.round(days * 10) / 10 : Math.round(days)
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="scroll-mt-8 font-serif text-3xl tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** The FSRS forgetting curve as MathML: semantic, accessible and natively rendered. */
function ForgettingCurveFormula() {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card px-5 py-4 text-xl">
      <math display="block" className="font-serif">
        <mi>R</mi>
        <mo>(</mo>
        <mi>t</mi>
        <mo>,</mo>
        <mi>S</mi>
        <mo>)</mo>
        <mo>=</mo>
        <msup>
          <mrow>
            <mo>(</mo>
            <mn>1</mn>
            <mo>+</mo>
            <mi>F</mi>
            <mo>·</mo>
            <mfrac>
              <mi>t</mi>
              <mi>S</mi>
            </mfrac>
            <mo>)</mo>
          </mrow>
          <mrow>
            <mo>−</mo>
            <mi>d</mi>
          </mrow>
        </msup>
      </math>
    </div>
  )
}

export function HowFsrsWorksPage() {
  const decay = DEFAULT_DECAY

  return (
    <>
      <Seo
        title="How FSRS works"
        description={DESCRIPTION}
        path={PATH}
        ogType="article"
        image={OG_IMAGE}
        article={{ publishedTime: PUBLISHED, modifiedTime: MODIFIED, section: 'Guides' }}
        jsonLd={[
          articleSchema({
            path: PATH,
            headline: TITLE,
            description: DESCRIPTION,
            imagePath: OG_IMAGE.path,
            datePublished: PUBLISHED,
            dateModified: MODIFIED,
          }),
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'How FSRS works', path: PATH },
          ]),
        ]}
      />

      <article className="mx-auto w-full max-w-3xl px-6 pt-12 pb-24">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <ol className="flex gap-2">
            <li>
              <Link to="/" className="rounded-sm hover:text-foreground">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">
              How FSRS works
            </li>
          </ol>
        </nav>

        <header className="mt-8 flex flex-col gap-5 border-b pb-10">
          <h1 className="font-serif text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
            {TITLE}
          </h1>
          <p className="text-lg text-pretty text-muted-foreground">
            FSRS, the Free Spaced Repetition Scheduler, decides when you should see each
            flashcard again. Instead of fixed rules, it uses a model of memory to predict
            the moment you are about to forget, and schedules the review just before. This
            guide explains how that model works, with no prior maths needed.
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            Published <time dateTime={PUBLISHED}>7 December 2026</time>
          </p>
        </header>

        <nav
          aria-labelledby="toc-heading"
          className="mt-10 rounded-xl border bg-card p-6"
        >
          <h2 id="toc-heading" className="text-sm font-medium">
            On this page
          </h2>
          <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="rounded-sm text-muted-foreground hover:text-foreground"
                >
                  <span className="font-mono text-xs text-brand">{i + 1}.</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-14 flex flex-col gap-14 text-[1.0625rem] leading-relaxed [&_p]:text-pretty">
          <Section id="forgetting-curve" title="The forgetting curve">
            <p>
              In the 1880s Hermann Ebbinghaus measured how quickly he forgot lists of
              nonsense syllables, and found that memory fades fast at first, then more
              slowly. That shape, the <strong>forgetting curve</strong>, is the starting
              point for every spaced repetition system.
            </p>
            <p>
              The second half of the idea is what makes spaced repetition work: each time
              you successfully recall something, the next decline is slower. Reviews are
              most valuable when they happen just as recall is starting to slip, early
              enough that you still remember, late enough that the review strengthens the
              memory.
            </p>
            <ForgettingCurveChart className="rounded-xl border bg-card p-5" />
            <p>
              FSRS describes the curve with a power function. The probability <var>R</var>{' '}
              that you can recall a card <var>t</var> days after your last review is:
            </p>
            <ForgettingCurveFormula />
            <p>
              Here <var>S</var> is the card’s stability, <var>d</var> is a decay constant
              ({decay} by default in FSRS-6), and <var>F</var> is chosen so that{' '}
              <var>R</var> is exactly 90% when <var>t</var> = <var>S</var>. A power curve
              rather than a pure exponential matters: your collection mixes memories that
              fade at different speeds, and their average forgets in a long-tailed way
              that a power function fits better.
            </p>
          </Section>

          <Section id="three-numbers" title="Three numbers per card">
            <p>
              FSRS is built on the <strong>DSR model</strong> of memory. Every card
              carries three variables:
            </p>
            <dl className="grid gap-4">
              {[
                {
                  term: 'Retrievability (R)',
                  def: 'The probability you can recall the card right now. It starts at 100% after a review and falls along the forgetting curve.',
                },
                {
                  term: 'Stability (S)',
                  def: 'How durable the memory is, measured in days: the time it takes for retrievability to fall from 100% to 90%. A card with a stability of 30 days is one you still have a 90% chance of recalling a month after reviewing it.',
                },
                {
                  term: 'Difficulty (D)',
                  def: 'How hard the material is for you, on a scale from 1 to 10. Difficult cards gain stability more slowly with each review.',
                },
              ].map((item) => (
                <div key={item.term} className="rounded-xl border bg-card p-5">
                  <dt className="font-medium">{item.term}</dt>
                  <dd className="mt-1 text-muted-foreground">{item.def}</dd>
                </div>
              ))}
            </dl>
            <p>
              A brand-new card has no memory yet. Your first rating sets its starting
              stability. With the default FSRS-6 parameters, a new card starts at:
            </p>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Initial stability for each first rating, default FSRS-6 parameters
                </caption>
                <thead className="bg-card">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      First rating
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Initial stability
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y font-mono">
                  {RATINGS.map((rating, i) => (
                    <tr key={rating}>
                      <td className="px-4 py-2.5 font-sans">{rating}</td>
                      <td className="px-4 py-2.5">
                        {formatDays(FSRS6_DEFAULT_WEIGHTS[i] ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground">
              Short learning steps (by default 1 and 10 minutes) are usually added on top
              of these for brand-new cards, so you see a card a couple of times on the day
              you learn it.
            </p>
          </Section>

          <Section id="reviews" title="What a review changes">
            <p>
              Each time you answer a card you rate your recall:{' '}
              <strong>Again, Hard, Good or Easy</strong>. FSRS then updates the card’s
              memory:
            </p>
            <ul className="ml-5 flex list-disc flex-col gap-3 marker:text-brand">
              <li>
                <strong>Remembered (Hard, Good or Easy):</strong> stability grows. It
                grows by a larger factor when the card is easy for you (low difficulty),
                when stability is still small, and when retrievability had dropped further
                before the review. That last effect is why a review at the edge of
                forgetting is worth more than one the day after you learned something.
              </li>
              <li>
                <strong>Forgotten (Again):</strong> the card “lapses”. Stability drops to
                a much smaller post-lapse value, though usually not all the way back to a
                new card’s, because some memory survives.
              </li>
              <li>
                <strong>Difficulty</strong> moves up after Again and Hard and down after
                Easy, with a gentle pull back towards a default so that one bad day does
                not mark a card as hard forever.
              </li>
            </ul>
            <p>
              The next review is then scheduled for the day the new forgetting curve
              crosses your desired retention. Schedulers usually add a small random “fuzz”
              to longer intervals, so cards you added together do not all fall due on the
              same day.
            </p>
          </Section>

          <Section id="desired-retention" title="Choosing your desired retention">
            <p>
              Desired retention is the one setting that matters most. It is the recall
              probability at which a card comes back for review, and it sets the trade-off
              between how much you remember and how much you review. For a card with a
              stability of {EXAMPLE_STABILITY} days, FSRS-6 would schedule the next review
              in:
            </p>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Interval until the next review for a card with {EXAMPLE_STABILITY}-day
                  stability, by desired retention
                </caption>
                <thead className="bg-card">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Desired retention
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Next review in
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y font-mono">
                  {RETENTION_ROWS.map((r) => (
                    <tr key={r} className={r === 0.9 ? 'bg-brand/5' : undefined}>
                      <td className="px-4 py-2.5">
                        {Math.round(r * 100)}%{r === 0.9 ? ' (default)' : ''}
                      </td>
                      <td className="px-4 py-2.5">
                        {formatDays(intervalForRetention(EXAMPLE_STABILITY, r))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Asking for higher retention shortens every interval, and the cost rises
              steeply: going from 90% to 97% means reviewing this card several times as
              often. Lower targets save time but you will fail, and relearn, more cards.
              90% is a sensible default; somewhere between 85% and 95% suits most people,
              depending on how much forgetting costs you.
            </p>
          </Section>

          <Section id="personalised" title="Personalised parameters">
            <p>
              The formulas above are controlled by a set of weights (21 in FSRS-6). The
              defaults were fitted to a very large set of anonymised review histories, so
              they work well from day one. But memory varies between people and subjects,
              and FSRS can fit the weights to <em>your</em> review log, choosing the
              values that best predict which cards you actually remembered.
            </p>
            <p>
              Ebbflow is designed to run this optimiser in your browser, so your history
              never leaves your device. It only offers to optimise once you have enough
              reviews (about a thousand) for the fit to be reliable, and it shows you how
              much better the new weights predict your past reviews before you apply them.
            </p>
          </Section>

          <Section id="versions" title="FSRS-6 and FSRS-7">
            <p>
              FSRS has improved steadily since its first release. FSRS-6 made the decay{' '}
              <var>d</var> a trainable parameter, so the shape of your forgetting curve
              can be personalised too. FSRS-7 adds a second, fast-fading memory component
              alongside the long-term one, which models same-day and short-interval
              reviews better, and it can schedule in fractions of a day.
            </p>
            <p>
              Ebbflow uses{' '}
              <a
                href="https://github.com/open-spaced-repetition/ts-fsrs"
                className="rounded-sm underline underline-offset-4 hover:text-brand"
              >
                ts-fsrs
              </a>
              , the open-source TypeScript implementation from the Open Spaced Repetition
              project, which supports both versions.
            </p>
          </Section>

          <Section id="further-reading" title="Further reading">
            <ul className="ml-5 flex list-disc flex-col gap-3 marker:text-brand">
              <li>
                Ye, J., Su, J. &amp; Cao, Y. (2022).{' '}
                <cite>
                  A Stochastic Shortest Path Algorithm for Optimizing Spaced Repetition
                  Scheduling.
                </cite>{' '}
                Proceedings of the 28th ACM SIGKDD Conference on Knowledge Discovery and
                Data Mining.
              </li>
              <li>
                Su, J., Ye, J., Nie, L., Cao, Y. &amp; Chen, Y. (2023).{' '}
                <cite>
                  Optimizing Spaced Repetition Schedule by Capturing the Dynamics of
                  Memory.
                </cite>{' '}
                IEEE Transactions on Knowledge and Data Engineering.
              </li>
              <li>
                Ebbinghaus, H. (1885). <cite>Über das Gedächtnis</cite> (Memory: A
                Contribution to Experimental Psychology).
              </li>
              <li>
                <a
                  href="https://github.com/open-spaced-repetition"
                  className="rounded-sm underline underline-offset-4 hover:text-brand"
                >
                  Open Spaced Repetition
                </a>
                : the open-source home of FSRS, its implementations and its public
                benchmark.
              </li>
            </ul>
          </Section>
        </div>

        <aside className="mt-16 flex flex-col items-start gap-4 rounded-xl border bg-card p-8">
          <h2 className="font-serif text-2xl tracking-tight">Put FSRS to work</h2>
          <p className="text-muted-foreground">
            Ebbflow is a local-first flashcard app built on FSRS. It is in early
            development.
          </p>
          <Button asChild>
            <Link to="/">Learn about Ebbflow</Link>
          </Button>
        </aside>
      </article>
    </>
  )
}
