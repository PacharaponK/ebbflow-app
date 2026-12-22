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
import { LanguageSwitcher, LanguageToggleButton } from '@/components/LanguageSwitcher'
import { marketingPath, useSyncSavedLocale, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { InstallAppButton, OfflineNotice } from './OfflineParts'
import { ThemeCycleButton, ThemeSwitcher } from './ThemeSwitcher'
import { useThemePreference } from './use-theme'

const SyncPanel =
  import.meta.env.VITE_SYNC === 'true' ? lazy(() => import('./SyncPanel')) : null

const ACCENT_DOTS = ['#A78BFA', '#3E63DD', '#F06CA8', '#35C98E', '#F5A63B'] as const
const focusRing =
  'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

/** App workspace layout (noindex: see per-page Seo props). */
export function AppLayout() {
  const { pathname } = useLocation()
  const { locale, t } = useT()
  useSyncSavedLocale(null)
  const [theme, setTheme] = useThemePreference()
  const [practising, setPractising] = useState(false)
  const isReviewRoute = Boolean(useMatch('/app/decks/:deckId/review')) || practising
  const [openedPath, setOpenedPath] = useState<string | null>(null)

  const reviewSidebarOpen = isReviewRoute && openedPath === pathname
  const sidebarHidden = isReviewRoute && !reviewSidebarOpen
  const homePath = marketingPath('/', locale)
  const guidePath = marketingPath('/how-fsrs-works', locale)

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground lg:flex-row">
      <a
        href="#app-main"
        className="sr-only z-50 rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('ข้ามไปยังเนื้อหา', 'Skip to content')}
      </a>

      {!isReviewRoute && (
        <header className="flex h-16 items-center justify-between gap-1.5 border-b border-border bg-rail/70 px-3 sm:gap-2 sm:px-5 lg:hidden">
          <Link
            to={homePath}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-full font-display text-xl font-bold tracking-tight text-foreground',
              focusRing,
            )}
            aria-label={t('หน้าหลัก Ebbflow', 'Ebbflow home')}
          >
            <BrandMark className="h-3.5 w-5" />
            <span>ebbflow</span>
          </Link>
          <div className="flex items-center gap-0.5 sm:gap-2">
            <Link
              to={guidePath}
              title={t('การทำงานของ FSRS', 'How FSRS works')}
              className={cn(
                'rounded-full p-2 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground max-[359px]:hidden sm:px-3',
                focusRing,
              )}
            >
              <BookOpen className="size-4 sm:hidden" aria-hidden="true" />
              <span className="max-sm:sr-only">
                {t('การทำงานของ FSRS', 'How FSRS works')}
              </span>
            </Link>
            <InstallAppButton compact />
            <LanguageToggleButton mode="app" />
            <ThemeCycleButton value={theme} onChange={setTheme} />
            <NavLink
              to="/app/browse"
              aria-label={t('การ์ดทั้งหมด', 'All cards')}
              title={t('การ์ดทั้งหมด', 'All cards')}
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
                  'rounded-full px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:px-4',
                  focusRing,
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-secondary-foreground',
                )
              }
            >
              {t('สำรับการ์ด', 'Decks')}
            </NavLink>
          </div>
        </header>
      )}

      {sidebarHidden ? (
        <button
          type="button"
          onClick={() => setOpenedPath(pathname)}
          aria-label={t('เปิดแถบด้านข้าง', 'Open sidebar')}
          title={t('เปิดแถบด้านข้าง', 'Open sidebar')}
          className={cn(
            'fixed top-4 left-4 z-30 hidden items-center justify-center rounded-full border border-border bg-card/90 p-2.5 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-secondary hover:text-foreground lg:inline-flex',
            focusRing,
          )}
        >
          <PanelLeftOpen className="size-4" aria-hidden="true" />
        </button>
      ) : (
        <aside
          aria-label={t('เมนูหลัก', 'Main navigation')}
          className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col justify-between border-r border-border bg-rail/70 lg:flex"
        >
          <div className="flex flex-col">
            <div className="flex h-14 items-center justify-between gap-2 border-b border-border px-4">
              <Link
                to={homePath}
                className={cn(
                  'flex items-center gap-2.5 rounded-full px-3 font-display text-2xl font-bold tracking-tight text-foreground',
                  focusRing,
                )}
                aria-label={t('หน้าหลัก Ebbflow', 'Ebbflow home')}
              >
                <BrandMark className="h-4 w-6" />
                <span>ebbflow</span>
              </Link>
              {isReviewRoute && (
                <button
                  type="button"
                  onClick={() => setOpenedPath(null)}
                  aria-label={t('ซ่อนแถบด้านข้าง', 'Hide sidebar')}
                  title={t('ซ่อนแถบด้านข้าง', 'Hide sidebar')}
                  className={cn(
                    'rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                    focusRing,
                  )}
                >
                  <PanelLeftClose className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <nav
              aria-label={t('พื้นที่ทำงาน', 'Workspace')}
              className="flex flex-col gap-1 px-4 py-4"
            >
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
                <span>{t('สำรับการ์ด', 'Decks')}</span>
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
                <span>{t('การ์ดทั้งหมด', 'All cards')}</span>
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
                <span>{t('สร้างสำรับใหม่', 'New deck')}</span>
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
                <span>{t('สำรับพร้อมใช้งาน', 'Starter decks')}</span>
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
                <span>{t('สถิติ', 'Statistics')}</span>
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
                <span>{t('นำเข้าและสำรองข้อมูล', 'Import & backup')}</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex flex-col gap-0.5 border-t border-border px-4 py-4">
            <div className="mb-1.5 flex items-center gap-1.5 px-3" aria-hidden="true">
              {ACCENT_DOTS.map((color) => (
                <span
                  key={color}
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            <Link
              to={guidePath}
              className={cn(
                'inline-flex items-center gap-2.5 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                focusRing,
              )}
            >
              <BookOpen className="size-4 shrink-0" aria-hidden="true" />
              <span>{t('การทำงานของ FSRS', 'How FSRS works')}</span>
            </Link>
            <Link
              to={homePath}
              className={cn(
                'inline-flex items-center gap-2.5 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
                focusRing,
              )}
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
              <span>{t('กลับไปหน้าเว็บไซต์', 'Back to website')}</span>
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
        {!isReviewRoute && (
          <section
            aria-label={t('การตั้งค่าการแสดงผล', 'Display settings')}
            className="sticky top-0 z-20 hidden h-14 items-center justify-end gap-2 border-b border-border bg-rail/40 px-6 backdrop-blur-md sm:px-10 lg:flex"
          >
            <InstallAppButton />
            <LanguageSwitcher mode="app" variant="subtle" />
            <ThemeSwitcher value={theme} onChange={setTheme} />
          </section>
        )}
        <Outlet context={setPractising} />
      </main>
    </div>
  )
}
