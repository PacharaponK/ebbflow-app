import { ArrowLeft, BookOpen, Layers } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { BrandMark } from '@/components/BrandMark'
import { cn } from '@/lib/utils'

const ACCENT_DOTS = ['#A78BFA', '#3E63DD', '#F06CA8', '#35C98E', '#F5A63B'] as const

/** โครงหน้าแอปแบบ Local-first สำหรับผู้ใช้งานทั่วไป (ไม่จัดทำดัชนี: ดู props ของ Seo ในแต่ละหน้า) */
export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground md:flex-row">
      <header className="flex h-16 items-center justify-between border-b border-border bg-rail/70 px-5 md:hidden">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-full font-display text-xl font-bold tracking-tight text-foreground"
          aria-label="หน้าหลัก Ebbflow"
        >
          <BrandMark className="h-3.5 w-5" />
          <span>ebbflow</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/how-fsrs-works"
            className="rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            การทำงานของ FSRS
          </Link>
          <NavLink
            to="/app"
            end
            className={({ isActive }) =>
              cn(
                'rounded-full px-4 py-1.5 text-xs font-semibold transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground',
              )
            }
          >
            สำรับการ์ด
          </NavLink>
        </div>
      </header>

      <aside
        aria-label="เมนูหลัก"
        className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col justify-between border-r border-border bg-rail/70 px-4 py-6 md:flex"
      >
        <div>
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-full px-3 pb-7 font-display text-2xl font-bold tracking-tight text-foreground"
            aria-label="หน้าหลัก Ebbflow"
          >
            <BrandMark className="h-4 w-6" />
            <span>ebbflow</span>
          </Link>

          <nav aria-label="พื้นที่ทำงาน" className="flex flex-col gap-1">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )
              }
            >
              <Layers className="size-4" aria-hidden="true" />
              <span>สำรับการ์ด</span>
            </NavLink>
          </nav>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-5">
          <div className="flex items-center gap-1.5 px-3" aria-hidden="true">
            {ACCENT_DOTS.map((color) => (
              <span
                key={color}
                className="size-2 rounded-full"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>

          <Link
            to="/how-fsrs-works"
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <BookOpen className="size-4" aria-hidden="true" />
            <span>การทำงานของ FSRS</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>กลับไปหน้าเว็บไซต์</span>
          </Link>
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  )
}
