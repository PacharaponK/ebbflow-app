import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { ghostButton } from './styles'

/** Keep the title anchored when actions or a long deck name wrap onto another line. */
export function AppPage({
  title,
  back,
  actions,
  children,
  className,
}: {
  title: string
  back?: true | { to: string; label: string }
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  const { t } = useT()
  const parent = back === true ? { to: '/app', label: t('สำรับการ์ด', 'Decks') } : back
  return (
    <section
      className={cn(
        'mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-5 sm:px-10 sm:py-10',
        className,
      )}
    >
      <header
        className={cn('flex items-start justify-between gap-2', !parent && 'flex-wrap')}
      >
        <h1 className="min-w-0 font-display text-3xl leading-10 font-bold text-balance wrap-anywhere sm:text-4xl sm:leading-11">
          {title}
        </h1>
        {(actions || parent) && (
          <div
            className={cn(
              'flex min-w-0 flex-wrap items-center gap-2',
              parent ? 'max-w-[45%] shrink-0 justify-end' : 'max-w-full',
            )}
          >
            {parent && (
              <Link
                to={parent.to}
                className={cn(
                  ghostButton,
                  'max-w-full min-w-0 px-2 max-sm:gap-1 max-sm:px-1 max-sm:text-xs',
                )}
                title={parent.label}
              >
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{parent.label}</span>
              </Link>
            )}
            {actions}
          </div>
        )}
      </header>
      {children}
    </section>
  )
}
