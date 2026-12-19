import { Menu, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { BrandMark } from '@/components/BrandMark'
import { ThemeCycleButton, ThemeSwitcher } from '@/features/app-shell/ThemeSwitcher'
import { useThemePreference } from '@/features/app-shell/use-theme'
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

const FOOTER_COLUMNS = [
  {
    heading: 'ผลิตภัณฑ์',
    links: [
      { label: 'เปิดแอป', to: '/app' },
      { label: 'สตูดิโอสร้างการ์ด', to: '/#demo' },
      { label: 'วิธีใช้งาน', to: '/#how-it-works' },
      { label: 'ราคา', to: '/#pricing' },
    ],
  },
  {
    heading: 'แหล่งเรียนรู้',
    links: [
      { label: 'การทำงานของ FSRS', to: '/how-fsrs-works' },
      { label: 'เส้นโค้งแห่งการลืม', to: '/how-fsrs-works#forgetting-curve' },
      { label: 'โมเดล DSR', to: '/how-fsrs-works#three-numbers' },
      { label: 'คำถามที่พบบ่อย', to: '/#faq' },
    ],
  },
  {
    heading: 'รูปแบบไฟล์และการใช้งาน',
    links: [
      { label: 'Anki .apkg', to: '/#formats' },
      { label: 'CSV และ TSV', to: '/#formats' },
      { label: 'ใช้งานแบบออฟไลน์', to: '/#formats' },
    ],
  },
  {
    heading: 'โปรเจกต์',
    links: [
      { label: 'ความเป็นส่วนตัว', to: '/#faq' },
      { label: 'การปรับพารามิเตอร์เฉพาะบุคคล', to: '/how-fsrs-works#personalised' },
      { label: 'FSRS-6 และ FSRS-7', to: '/how-fsrs-works#versions' },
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
      { label: 'งานวิจัยอ้างอิง', to: '/how-fsrs-works#further-reading' },
    ],
  },
] as const

function scrollToAnchor(hash: string) {
  if (!hash) return
  const id = hash.slice(1)
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'auto', block: 'start' })
  })
}

export function MarketingLayout() {
  const [theme, setTheme] = useThemePreference()
  const { pathname, hash, key } = useLocation()
  const [openedKey, setOpenedKey] = useState<string | null>(null)
  const menuOpen = openedKey === key
  const menuId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)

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
    if (pathname === '/' && hash === targetHash) {
      scrollToAnchor(targetHash)
    }
  }

  return (
    <div className="marketing flex min-h-svh flex-col overflow-x-clip bg-background text-foreground">
      <a
        href="#main"
        className={cn(
          'sr-only z-50 rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3',
          focusRing,
        )}
      >
        ข้ามไปยังเนื้อหา
      </a>

      <header className="relative z-20">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-2 px-4 sm:h-20 sm:gap-4 sm:px-6">
          <Link
            to="/"
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-full font-display text-xl font-bold tracking-tight whitespace-nowrap text-foreground sm:gap-2.5 sm:text-2xl',
              focusRing,
            )}
            aria-label="หน้าหลัก Ebbflow"
          >
            <BrandMark className="h-4 w-6 shrink-0" />
            <span>ebbflow</span>
          </Link>

          <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 md:flex lg:gap-2">
            <Link
              to="/#how-it-works"
              onClick={() => handleSectionLinkClick('#how-it-works')}
              className={cn(
                'inline-flex rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
                focusRing,
              )}
            >
              วิธีใช้งาน
            </Link>
            <NavLink to="/how-fsrs-works" className={navLinkClass}>
              การทำงานของ FSRS
            </NavLink>
            <Link
              to="/#pricing"
              onClick={() => handleSectionLinkClick('#pricing')}
              className={cn(
                'inline-flex rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
                focusRing,
              )}
            >
              ราคา
            </Link>
            <Link
              to="/#faq"
              onClick={() => handleSectionLinkClick('#faq')}
              className={cn(
                'inline-flex rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-foreground',
                focusRing,
              )}
            >
              คำถามที่พบบ่อย
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* On phones the theme switch sits in the menu: the bar has no room for it. */}
            <ThemeCycleButton
              value={theme}
              onChange={setTheme}
              className="hidden md:inline-flex"
            />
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
              <span>เมนู</span>
              <span className="sr-only"> นำทาง</span>
            </button>
            <Link
              to="/app"
              className={cn(
                'inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-opacity hover:opacity-90 sm:px-5 sm:py-2.5',
                focusRing,
              )}
            >
              เปิดแอป
            </Link>
          </div>
        </div>

        {menuOpen && (
          <nav
            id={menuId}
            aria-label="เมนูหลักบนมือถือ"
            className="border-y border-border bg-card/95 px-4 py-3 shadow-sm backdrop-blur md:hidden"
          >
            <ul className="mx-auto flex max-w-[1200px] flex-col gap-1">
              <li>
                <Link
                  to="/#how-it-works"
                  onClick={() => handleSectionLinkClick('#how-it-works')}
                  className={mobileNavLinkClass({ isActive: false })}
                >
                  วิธีใช้งาน
                </Link>
              </li>
              <li>
                <NavLink
                  to="/how-fsrs-works"
                  onClick={() => setOpenedKey(null)}
                  className={mobileNavLinkClass}
                >
                  การทำงานของ FSRS
                </NavLink>
              </li>
              <li>
                <Link
                  to="/#pricing"
                  onClick={() => handleSectionLinkClick('#pricing')}
                  className={mobileNavLinkClass({ isActive: false })}
                >
                  ราคา
                </Link>
              </li>
              <li>
                <Link
                  to="/#faq"
                  onClick={() => handleSectionLinkClick('#faq')}
                  className={mobileNavLinkClass({ isActive: false })}
                >
                  คำถามที่พบบ่อย
                </Link>
              </li>
            </ul>
            <div className="mx-auto mt-2 max-w-[1200px] border-t border-border pt-3">
              <ThemeSwitcher value={theme} onChange={setTheme} />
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
            <div className="flex flex-col gap-3">
              <Link
                to="/"
                className="font-serif text-6xl tracking-tight text-white italic sm:text-7xl"
                aria-label="หน้าหลัก Ebbflow"
              >
                ebbflow
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-[#FAF1E6]/65">
                แฟลชการ์ดที่จัดตารางทบทวนด้วยโมเดลความจำ FSRS
              </p>
            </div>

            <nav
              aria-label="เมนูลิงก์ส่วนท้าย"
              className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 lg:grid-cols-5"
            >
              {FOOTER_COLUMNS.map((col) => (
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
            <p>Ebbflow · ระบบทบทวนแบบเว้นระยะ · พัฒนาแบบเปิดเผย</p>
            <div className="flex items-center gap-6">
              <Link to="/#faq" className="transition-colors hover:text-white">
                คำถามที่พบบ่อย
              </Link>
              <Link to="/app" className="transition-colors hover:text-white">
                เปิดแอป
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
