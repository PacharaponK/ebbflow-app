import {
  ArrowDownUp,
  ArrowLeft,
  BookOpen,
  ChartColumn,
  Layers,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router'
import { BrandMark } from '@/components/BrandMark'
import { cn } from '@/lib/utils'
import { InstallAppButton, OfflineNotice } from './OfflineParts'
import { ThemeCycleButton, ThemeSwitcher } from './ThemeSwitcher'
import { useThemePreference } from './use-theme'

const SyncPanel =
  import.meta.env.VITE_SYNC === 'true' ? lazy(() => import('./SyncPanel')) : null

const ACCENT_DOTS = ['#A78BFA', '#3E63DD', '#F06CA8', '#35C98E', '#F5A63B'] as const
const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** โครงหน้าแอป สำหรับผู้ใช้งานทั่วไป (ไม่จัดทำดัชนี: ดู props ของ Seo ในแต่ละหน้า) */
export function AppLayout() {
  const { pathname } = useLocation()
  const [theme, setTheme] = useThemePreference()
  const isReviewRoute = Boolean(useMatch('/app/decks/:deckId/review'))
  const [openedPath, setOpenedPath] = useState<string | null>(null)

  const reviewSidebarOpen = isReviewRoute && openedPath === pathname
  const sidebarHidden = isReviewRoute && !reviewSidebarOpen

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground lg:flex-row">
      <a
        href="#app-main"
        className="sr-only z-50 rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        ข้ามไปยังเนื้อหา
      </a>

      {!isReviewRoute && (
        <header className="flex h-16 items-center justify-between border-b border-border bg-rail/70 px-5 lg:hidden">
          <Link
            to="/"
            className={cn(
              'flex items-center gap-2 rounded-full font-display text-xl font-bold tracking-tight text-foreground',
              focusRing,
            )}
            aria-label="หน้าหลัก Ebbflow"
          >
            <BrandMark className="h-3.5 w-5" />
            <span>ebbflow</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              to="/how-fsrs-works"
              title="การทำงานของ FSRS"
              className={cn(
                'rounded-full p-2 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground max-[359px]:hidden sm:px-3',
                focusRing,
              )}
            >
              <BookOpen className="size-4 sm:hidden" aria-hidden="true" />
              <span className="max-sm:sr-only">การทำงานของ FSRS</span>
            </Link>
            <InstallAppButton compact />
            <ThemeCycleButton value={theme} onChange={setTheme} />
            <NavLink
              to="/app/browse"
              aria-label="การ์ดทั้งหมด"
              title="การ์ดทั้งหมด"
              className={({ isActive }) =>
                cn(
                  'rounded-full p-2 transition-colors',
                  focusRing,
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )
              }
            >
              <Search className="size-4" aria-hidden="true" />
            </NavLink>
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                cn(
                  'rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors',
                  focusRing,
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
      )}

      {sidebarHidden ? (
        <button
          type="button"
          onClick={() => setOpenedPath(pathname)}
          aria-label="เปิดแถบด้านข้าง"
          title="เปิดแถบด้านข้าง"
          className={cn(
            'fixed top-4 left-4 z-30 hidden items-center justify-center rounded-full border border-border bg-card/90 p-2.5 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-secondary hover:text-foreground lg:inline-flex',
            focusRing,
          )}
        >
          <PanelLeftOpen className="size-4" aria-hidden="true" />
        </button>
      ) : (
        <aside
          aria-label="เมนูหลัก"
          className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col justify-between border-r border-border bg-rail/70 px-4 py-6 lg:flex"
        >
          <div>
            <div className="flex items-center justify-between gap-2 pb-7">
              <Link
                to="/"
                className={cn(
                  'flex items-center gap-2.5 rounded-full px-3 font-display text-2xl font-bold tracking-tight text-foreground',
                  focusRing,
                )}
                aria-label="หน้าหลัก Ebbflow"
              >
                <BrandMark className="h-4 w-6" />
                <span>ebbflow</span>
              </Link>
              {isReviewRoute && (
                <button
                  type="button"
                  onClick={() => setOpenedPath(null)}
                  aria-label="ซ่อนแถบด้านข้าง"
                  title="ซ่อนแถบด้านข้าง"
                  className={cn(
                    'rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                    focusRing,
                  )}
                >
                  <PanelLeftClose className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <nav aria-label="พื้นที่ทำงาน" className="flex flex-col gap-1">
              <NavLink
                to="/app"
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                    focusRing,
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <Layers className="size-4" aria-hidden="true" />
                <span>สำรับการ์ด</span>
              </NavLink>
              <NavLink
                to="/app/browse"
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                    focusRing,
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <Search className="size-4" aria-hidden="true" />
                <span>การ์ดทั้งหมด</span>
              </NavLink>
              <NavLink
                to="/app/decks/new"
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                    focusRing,
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>สร้างสำรับใหม่</span>
              </NavLink>
              <NavLink
                to="/app/starter-decks"
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                    focusRing,
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <Library className="size-4" aria-hidden="true" />
                <span>สำรับพร้อมใช้งาน</span>
              </NavLink>
              <NavLink
                to="/app/stats"
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                    focusRing,
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <ChartColumn className="size-4" aria-hidden="true" />
                <span>สถิติ</span>
              </NavLink>
              <NavLink
                to="/app/import"
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                    focusRing,
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                <ArrowDownUp className="size-4" aria-hidden="true" />
                <span>นำเข้าและสำรองข้อมูล</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-5">
            <InstallAppButton />
            <ThemeSwitcher value={theme} onChange={setTheme} />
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
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                focusRing,
              )}
            >
              <BookOpen className="size-4" aria-hidden="true" />
              <span>การทำงานของ FSRS</span>
            </Link>
            <Link
              to="/"
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                focusRing,
              )}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>กลับไปหน้าเว็บไซต์</span>
            </Link>
          </div>
        </aside>
      )}

      <main
        id="app-main"
        className={cn('flex min-w-0 flex-1 flex-col', sidebarHidden && 'lg:pl-14')}
      >
        <OfflineNotice />
        {SyncPanel && (
          <Suspense fallback={null}>
            <SyncPanel />
          </Suspense>
        )}
        <Outlet />
      </main>
    </div>
  )
}
