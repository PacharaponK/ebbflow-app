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
    heading: 'รูปแบบไฟล์',
    links: [
      { label: 'Anki .apkg', to: '/#formats' },
      { label: 'CSV และ TSV', to: '/#formats' },
      { label: 'Cloze และ LaTeX', to: '/#formats' },
      { label: 'PWA แบบออฟไลน์', to: '/#how-it-works' },
    ],
  },
  {
    heading: 'โปรเจกต์',
    links: [
      { label: 'ความเป็นส่วนตัวแบบ Local-first', to: '/#faq' },
      { label: 'การปรับพารามิเตอร์เฉพาะบุคคล', to: '/how-fsrs-works#personalised' },
      { label: 'คาดการณ์ภาระงาน 30 วัน', to: '/#how-it-works' },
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

export function MarketingLayout() {
  return (
    <div className="marketing flex min-h-svh flex-col overflow-x-clip bg-background text-foreground">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        ข้ามไปยังเนื้อหา
      </a>

      <header className="relative z-20">
        <div className="mx-auto flex h-20 w-full max-w-[1200px] items-center justify-between gap-4 px-6">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded-full font-display text-2xl font-bold tracking-tight text-foreground"
            aria-label="หน้าหลัก Ebbflow"
          >
            <BrandMark className="h-4 w-6" />
            <span>ebbflow</span>
          </Link>

          <nav aria-label="เมนูหลัก" className="flex items-center gap-1 sm:gap-2">
            <Link
              to="/#how-it-works"
              className="hidden rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground lg:inline-flex"
            >
              ฟีเจอร์
            </Link>
            <Link
              to="/#how-it-works"
              className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground md:inline-flex"
            >
              <span>วิธีใช้งาน</span>
              <ChevronDown className="size-3.5 opacity-60" aria-hidden="true" />
            </Link>
            <NavLink to="/how-fsrs-works" className={navLinkClass}>
              การทำงานของ FSRS
            </NavLink>
            <Link
              to="/#pricing"
              className="hidden rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground md:inline-flex"
            >
              ราคา
            </Link>
            <Link
              to="/#faq"
              className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground lg:inline-flex"
            >
              <span>คำถามที่พบบ่อย</span>
              <ChevronDown className="size-3.5 opacity-60" aria-hidden="true" />
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-4">
            <Link
              to="/how-fsrs-works"
              className="hidden text-sm font-medium text-foreground/80 transition-colors hover:text-foreground sm:inline-flex"
            >
              คู่มือ
            </Link>
            <Link
              to="/app"
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              เปิดแอป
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
                aria-label="หน้าหลัก Ebbflow"
              >
                ebbflow
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-[#FAF1E6]/65">
                แฟลชการ์ดแบบออฟไลน์เฟิร์ส ที่จัดตารางทบทวนด้วยโมเดลความจำ FSRS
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
            <p>Ebbflow · ระบบทบทวนแบบเว้นระยะแบบ Local-first · พัฒนาแบบเปิดเผย</p>
            <div className="flex items-center gap-6">
              <Link to="/#faq" className="transition-colors hover:text-white">
                ความเป็นส่วนตัว
              </Link>
              <Link to="/#pricing" className="transition-colors hover:text-white">
                เงื่อนไข
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
