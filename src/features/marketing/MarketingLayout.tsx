import { Menu, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { BrandMark } from '@/components/BrandMark'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import {
  type Locale,
  localeFromPath,
  marketingPath,
  RouteLocaleContext,
  setLocale,
  useSyncSavedLocale,
} from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { FooterRibbonWave } from './RibbonMotif'

const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
    focusRing,
    isActive && 'bg-card/80 text-foreground',
  )

const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-medium text-foreground/85 transition-colors hover:bg-secondary hover:text-foreground',
    focusRing,
    isActive && 'bg-secondary font-semibold text-foreground',
  )

type FooterLink = { label: string; to: string } | { label: string; href: string }

function getFooterColumns(locale: Locale): { heading: string; links: FooterLink[] }[] {
  const home = marketingPath('/', locale)
  const homeHash = (hash: string) => `${home}#${hash}`
  const guide = marketingPath('/how-fsrs-works', locale)
  const guideHash = (hash: string) => `${guide}#${hash}`

  if (locale === 'en') {
    return [
      {
        heading: 'Product',
        links: [
          { label: 'Open app', to: '/app' },
          { label: 'Card studio', to: homeHash('demo') },
          { label: 'How it works', to: homeHash('how-it-works') },
          { label: 'Pricing', to: homeHash('pricing') },
        ],
      },
      {
        heading: 'Learn',
        links: [
          { label: 'How FSRS works', to: guide },
          { label: 'Forgetting curve', to: guideHash('forgetting-curve') },
          { label: 'DSR model', to: guideHash('three-numbers') },
          { label: 'FAQ', to: homeHash('faq') },
        ],
      },
      {
        heading: 'Formats & offline',
        links: [
          { label: 'Anki .apkg', to: homeHash('formats') },
          { label: 'CSV & TSV', to: homeHash('formats') },
          { label: 'Offline use', to: homeHash('formats') },
        ],
      },
      {
        heading: 'Project',
        links: [
          { label: 'Privacy', to: homeHash('faq') },
          { label: 'Personalised parameters', to: guideHash('personalised') },
          { label: 'FSRS-6 & FSRS-7', to: guideHash('versions') },
        ],
      },
      {
        heading: 'Open source',
        links: [
          {
            label: 'ts-fsrs',
            href: 'https://github.com/open-spaced-repetition/ts-fsrs',
          },
          {
            label: 'Open Spaced Repetition',
            href: 'https://github.com/open-spaced-repetition',
          },
          { label: 'Further reading', to: guideHash('further-reading') },
        ],
      },
    ]
  }

  return [
    {
      heading: 'ผลิตภัณฑ์',
      links: [
        { label: 'เปิดแอป', to: '/app' },
        { label: 'สตูดิโอสร้างการ์ด', to: homeHash('demo') },
        { label: 'วิธีใช้งาน', to: homeHash('how-it-works') },
        { label: 'ราคา', to: homeHash('pricing') },
      ],
    },
    {
      heading: 'แหล่งเรียนรู้',
      links: [
        { label: 'การทำงานของ FSRS', to: guide },
        { label: 'เส้นโค้งแห่งการลืม', to: guideHash('forgetting-curve') },
        { label: 'โมเดล DSR', to: guideHash('three-numbers') },
        { label: 'คำถามที่พบบ่อย', to: homeHash('faq') },
      ],
    },
    {
      heading: 'รูปแบบไฟล์และการใช้งาน',
      links: [
        { label: 'Anki .apkg', to: homeHash('formats') },
        { label: 'CSV และ TSV', to: homeHash('formats') },
        { label: 'ใช้งานแบบออฟไลน์', to: homeHash('formats') },
      ],
    },
    {
      heading: 'โปรเจกต์',
      links: [
        { label: 'ความเป็นส่วนตัว', to: homeHash('faq') },
        { label: 'การปรับพารามิเตอร์เฉพาะบุคคล', to: guideHash('personalised') },
        { label: 'FSRS-6 และ FSRS-7', to: guideHash('versions') },
      ],
    },
    {
      heading: 'โอเพนซอร์ส',
      links: [
        {
          label: 'ts-fsrs',
          href: 'https://github.com/open-spaced-repetition/ts-fsrs',
        },
        {
          label: 'Open Spaced Repetition',
          href: 'https://github.com/open-spaced-repetition',
        },
        { label: 'งานวิจัยอ้างอิง', to: guideHash('further-reading') },
      ],
    },
  ]
}

function scrollToAnchor(hash: string) {
  if (!hash) return
  const id = hash.slice(1)
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'auto', block: 'start' })
  })
}

export function MarketingLayout() {
  const { pathname, hash, key } = useLocation()
  const locale = localeFromPath(pathname)
  const isEn = locale === 'en'
  const homePath = marketingPath('/', locale)
  const guidePath = marketingPath('/how-fsrs-works', locale)
  const [openedKey, setOpenedKey] = useState<string | null>(null)
  const menuOpen = openedKey === key
  const menuId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)

  useSyncSavedLocale(locale)

  useEffect(() => {
    if (!hash) return
    const id = hash.slice(1)
    const frame = requestAnimationFrame(() => {
      if (window.location.pathname === pathname) {
        document.getElementById(id)?.scrollIntoView({ behavior: 'auto', block: 'start' })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash])

  useEffect(() => {
    if (!menuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpenedKey(null)
      toggleRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  function handleSectionLinkClick(targetHash: string) {
    setOpenedKey(null)
    if (pathname === homePath && hash === targetHash) {
      scrollToAnchor(targetHash)
    }
  }

  const footerColumns = getFooterColumns(locale)

  return (
    <RouteLocaleContext.Provider value={locale}>
      <div className="marketing flex min-h-svh flex-col overflow-x-clip bg-background text-foreground">
        <a
          href="#main"
          className={cn(
            'sr-only z-50 rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3',
            focusRing,
          )}
        >
          {isEn ? 'Skip to content' : 'ข้ามไปยังเนื้อหา'}
        </a>

        <header className="relative z-20">
          <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-2 px-4 sm:h-20 sm:gap-4 sm:px-6">
            <Link
              to={homePath}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-full font-display text-xl font-bold tracking-tight whitespace-nowrap text-foreground sm:gap-2.5 sm:text-2xl',
                focusRing,
              )}
              aria-label={isEn ? 'Ebbflow home' : 'หน้าหลัก Ebbflow'}
            >
              <BrandMark className="h-4 w-6 shrink-0" />
              <span>ebbflow</span>
            </Link>

            <nav
              aria-label={isEn ? 'Primary navigation' : 'เมนูหลัก'}
              className="hidden items-center gap-1 md:flex lg:gap-2"
            >
              <Link
                to={`${homePath}#how-it-works`}
                onClick={() => handleSectionLinkClick('#how-it-works')}
                className={cn(
                  'inline-flex rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
                  focusRing,
                )}
              >
                {isEn ? 'How it works' : 'วิธีใช้งาน'}
              </Link>
              <NavLink to={guidePath} className={navLinkClass}>
                {isEn ? 'How FSRS works' : 'การทำงานของ FSRS'}
              </NavLink>
              <Link
                to={`${homePath}#pricing`}
                onClick={() => handleSectionLinkClick('#pricing')}
                className={cn(
                  'inline-flex rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
                  focusRing,
                )}
              >
                {isEn ? 'Pricing' : 'ราคา'}
              </Link>
              <Link
                to={`${homePath}#faq`}
                onClick={() => handleSectionLinkClick('#faq')}
                className={cn(
                  'inline-flex rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
                  focusRing,
                )}
              >
                {isEn ? 'FAQ' : 'คำถามที่พบบ่อย'}
              </Link>
            </nav>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <LanguageSwitcher mode="route" className="hidden md:inline-grid" />
              <button
                ref={toggleRef}
                type="button"
                aria-expanded={menuOpen}
                aria-controls={menuId}
                onClick={() => setOpenedKey(menuOpen ? null : key)}
                className={cn(
                  'inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:bg-secondary md:hidden',
                  focusRing,
                )}
              >
                {menuOpen ? (
                  <X className="size-4" aria-hidden="true" />
                ) : (
                  <Menu className="size-4" aria-hidden="true" />
                )}
                <span>{isEn ? 'Menu' : 'เมนู'}</span>
                <span className="sr-only">{isEn ? ' navigation' : ' นำทาง'}</span>
              </button>
              <Link
                to="/app"
                onClick={() => setLocale(locale)}
                className={cn(
                  'inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-opacity hover:opacity-90 sm:px-5 sm:py-2.5',
                  focusRing,
                )}
              >
                {isEn ? 'Open app' : 'เปิดแอป'}
              </Link>
            </div>
          </div>

          {menuOpen && (
            <nav
              id={menuId}
              aria-label={isEn ? 'Mobile navigation' : 'เมนูหลักบนมือถือ'}
              className="border-y border-border bg-card/95 px-4 py-3 shadow-sm backdrop-blur md:hidden"
            >
              <ul className="mx-auto flex max-w-[1200px] flex-col gap-1">
                <li>
                  <Link
                    to={`${homePath}#how-it-works`}
                    onClick={() => handleSectionLinkClick('#how-it-works')}
                    className={mobileNavLinkClass({ isActive: false })}
                  >
                    {isEn ? 'How it works' : 'วิธีใช้งาน'}
                  </Link>
                </li>
                <li>
                  <NavLink
                    to={guidePath}
                    onClick={() => setOpenedKey(null)}
                    className={mobileNavLinkClass}
                  >
                    {isEn ? 'How FSRS works' : 'การทำงานของ FSRS'}
                  </NavLink>
                </li>
                <li>
                  <Link
                    to={`${homePath}#pricing`}
                    onClick={() => handleSectionLinkClick('#pricing')}
                    className={mobileNavLinkClass({ isActive: false })}
                  >
                    {isEn ? 'Pricing' : 'ราคา'}
                  </Link>
                </li>
                <li>
                  <Link
                    to={`${homePath}#faq`}
                    onClick={() => handleSectionLinkClick('#faq')}
                    className={mobileNavLinkClass({ isActive: false })}
                  >
                    {isEn ? 'FAQ' : 'คำถามที่พบบ่อย'}
                  </Link>
                </li>
              </ul>
              <div className="mx-auto mt-3 flex max-w-[1200px] items-center justify-between border-t border-border pt-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {isEn ? 'Language' : 'ภาษา'}
                </span>
                <LanguageSwitcher mode="route" />
              </div>
            </nav>
          )}
        </header>

        <main id="main" className="flex flex-1 flex-col">
          <Outlet />
        </main>

        <FooterRibbonWave />

        <footer className="bg-kage-footer text-[#FAF1E6]">
          <div className="mx-auto w-full max-w-[1200px] px-6 pt-12 pb-16 sm:pt-16">
            <div className="flex flex-col justify-between gap-12 lg:flex-row lg:items-start">
              <div className="flex flex-col items-start gap-3">
                <Link
                  to={homePath}
                  className="font-serif text-6xl tracking-tight text-white italic sm:text-7xl"
                  aria-label={isEn ? 'Ebbflow home' : 'หน้าหลัก Ebbflow'}
                >
                  ebbflow
                </Link>
                <p className="max-w-xs text-sm leading-relaxed text-[#FAF1E6]/65">
                  {isEn
                    ? 'Flashcards scheduled by the FSRS memory model.'
                    : 'แฟลชการ์ดที่จัดตารางทบทวนด้วยโมเดลความจำ FSRS'}
                </p>
                <LanguageSwitcher mode="route" className="mt-1" />
              </div>

              <nav
                aria-label={isEn ? 'Footer navigation' : 'เมนูลิงก์ส่วนท้าย'}
                className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 lg:grid-cols-5"
              >
                {footerColumns.map((col) => (
                  <div key={col.heading} className="flex flex-col gap-3">
                    <h2 className="text-xs font-semibold tracking-wide text-[#FAF1E6]/55">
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
                              onClick={
                                item.to === '/app' ? () => setLocale(locale) : undefined
                              }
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
              <p>
                {isEn
                  ? 'Ebbflow · Spaced repetition flashcards · Built in the open'
                  : 'Ebbflow · ระบบทบทวนแบบเว้นระยะ · พัฒนาแบบเปิดเผย'}
              </p>
              <div className="flex items-center gap-6">
                <Link
                  to={`${homePath}#faq`}
                  className="transition-colors hover:text-white"
                >
                  {isEn ? 'FAQ' : 'คำถามที่พบบ่อย'}
                </Link>
                <Link
                  to="/app"
                  onClick={() => setLocale(locale)}
                  className="transition-colors hover:text-white"
                >
                  {isEn ? 'Open app' : 'เปิดแอป'}
                </Link>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </RouteLocaleContext.Provider>
  )
}
