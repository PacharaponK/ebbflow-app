import { ChevronDown } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { BrandMark } from '@/components/BrandMark'
import { cn } from '@/lib/utils'
import { FooterRibbonWave } from './RibbonMotif'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground',
    isActive && 'bg-card/80 text-foreground',
  )

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: [
      { label: 'Open app', to: '/app' },
      { label: 'Card studio', to: '/#demo' },
      { label: 'How it works', to: '/#how-it-works' },
      { label: 'Pricing', to: '/#pricing' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'How FSRS works', to: '/how-fsrs-works' },
      { label: 'Forgetting curve', to: '/how-fsrs-works#forgetting-curve' },
      { label: 'DSR model', to: '/how-fsrs-works#three-numbers' },
      { label: 'FAQ', to: '/#faq' },
    ],
  },
  {
    heading: 'Formats',
    links: [
      { label: 'Anki .apkg', to: '/#formats' },
      { label: 'CSV & TSV', to: '/#formats' },
      { label: 'Cloze & LaTeX', to: '/#formats' },
      { label: 'Offline PWA', to: '/#how-it-works' },
    ],
  },
  {
    heading: 'Project',
    links: [
      { label: 'Local-first privacy', to: '/#faq' },
      { label: 'Parameter fitting', to: '/how-fsrs-works#personalised' },
      { label: '30-day forecast', to: '/#how-it-works' },
      { label: 'FSRS-6 & FSRS-7', to: '/how-fsrs-works#versions' },
    ],
  },
  {
    heading: 'Open Source',
    links: [
      {
        label: 'ts-fsrs',
        href: 'https://github.com/open-spaced-repetition/ts-fsrs',
      },
      {
        label: 'Open Spaced Repetition',
        href: 'https://github.com/open-spaced-repetition',
      },
      { label: 'Research papers', to: '/how-fsrs-works#further-reading' },
    ],
  },
] as const

export function MarketingLayout() {
  return (
    <div className="marketing flex min-h-svh flex-col overflow-x-clip bg-background text-foreground">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <header className="relative z-20">
        <div className="mx-auto flex h-20 w-full max-w-[1200px] items-center justify-between gap-4 px-6">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded-full font-display text-2xl font-bold tracking-tight text-foreground"
            aria-label="Ebbflow home"
          >
            <BrandMark className="h-4 w-6" />
            <span>ebbflow</span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <Link
              to="/#how-it-works"
              className="hidden rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground lg:inline-flex"
            >
              Features
            </Link>
            <Link
              to="/#how-it-works"
              className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground md:inline-flex"
            >
              <span>How it works</span>
              <ChevronDown className="size-3.5 opacity-60" aria-hidden="true" />
            </Link>
            <NavLink to="/how-fsrs-works" className={navLinkClass}>
              How FSRS works
            </NavLink>
            <Link
              to="/#pricing"
              className="hidden rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground md:inline-flex"
            >
              Pricing
            </Link>
            <Link
              to="/#faq"
              className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground lg:inline-flex"
            >
              <span>FAQ</span>
              <ChevronDown className="size-3.5 opacity-60" aria-hidden="true" />
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-4">
            <Link
              to="/how-fsrs-works"
              className="hidden text-sm font-medium text-foreground/80 transition-colors hover:text-foreground sm:inline-flex"
            >
              Guide
            </Link>
            <Link
              to="/app"
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Open app
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col">
        <Outlet />
      </main>

      <FooterRibbonWave />

      <footer className="bg-kage-footer text-[#FAF1E6]">
        <div className="mx-auto w-full max-w-[1200px] px-6 pt-12 pb-16 sm:pt-16">
          <div className="flex flex-col justify-between gap-12 lg:flex-row lg:items-start">
            <div className="flex flex-col gap-3">
              <Link
                to="/"
                className="font-serif text-6xl tracking-tight text-white italic sm:text-7xl"
                aria-label="Ebbflow home"
              >
                ebbflow
              </Link>
              <p className="max-w-xs text-sm text-[#FAF1E6]/65">
                Offline-first flashcards scheduled by the FSRS memory model.
              </p>
            </div>

            <nav
              aria-label="Footer"
              className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 lg:grid-cols-5"
            >
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.heading} className="flex flex-col gap-3">
                  <h2 className="text-[11px] font-semibold tracking-[0.14em] text-[#FAF1E6]/50 uppercase">
                    {col.heading}
                  </h2>
                  <ul className="flex flex-col gap-2 text-sm text-[#FAF1E6]/85">
                    {col.links.map((item) => (
                      <li key={item.label}>
                        {'href' in item ? (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noreferrer"
                            className="transition-colors hover:text-white"
                          >
                            {item.label}
                          </a>
                        ) : (
                          <Link
                            to={item.to}
                            className="transition-colors hover:text-white"
                          >
                            {item.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div className="mt-14 flex flex-col justify-between gap-4 border-t border-white/10 pt-8 text-xs text-[#FAF1E6]/55 sm:flex-row sm:items-center">
            <p>Ebbflow · Local-first spaced repetition · Built in the open</p>
            <div className="flex items-center gap-6">
              <Link to="/#faq" className="transition-colors hover:text-white">
                Privacy
              </Link>
              <Link to="/#pricing" className="transition-colors hover:text-white">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
