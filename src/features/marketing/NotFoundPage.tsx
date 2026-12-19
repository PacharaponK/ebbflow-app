import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/button'
import { marketingPath, useT } from '@/lib/i18n'

export function NotFoundPage() {
  const { locale, t } = useT()

  return (
    <>
      <Seo
        title={t('ไม่พบหน้านี้', 'Page not found')}
        description={t(
          'ไม่พบหน้าที่คุณกำลังค้นหาในระบบของ Ebbflow',
          'The page you are looking for could not be found on Ebbflow.',
        )}
        noindex
      />
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-6 py-24">
        <p className="font-mono text-sm text-brand">404</p>
        <h1 className="font-display text-4xl leading-tight font-bold tracking-tight">
          {t('ไม่พบหน้านี้', 'Page not found')}
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          {t(
            'หน้านี้อาจถูกลบ ย้ายที่อยู่ หรือไม่เคยมีอยู่จริง ลองตรวจสอบลิงก์อีกครั้ง หรือกลับไปยังหน้าหลัก',
            'This page may have been removed, moved, or never existed. Check the URL or head back home.',
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild className="rounded-full px-6">
            <Link to={marketingPath('/', locale)}>{t('กลับหน้าหลัก', 'Back to home')}</Link>
          </Button>
          <Button asChild variant="secondary" className="rounded-full px-6">
            <Link to={marketingPath('/how-fsrs-works', locale)}>
              {t('การทำงานของ FSRS', 'How FSRS works')}
            </Link>
          </Button>
        </div>
      </section>
    </>
  )
}
