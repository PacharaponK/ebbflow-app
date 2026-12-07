import { Link } from 'react-router'
import { Seo } from '@/components/Seo'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <>
      <Seo
        title="Page not found"
        description="The page you were looking for does not exist."
        noindex
      />
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-6 py-24">
        <p className="font-mono text-sm text-brand">404</p>
        <h1 className="font-serif text-4xl tracking-tight">Page not found</h1>
        <p className="text-muted-foreground">
          This page has ebbed away, or never existed. Check the address, or head back
          home.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/">Back to home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/how-fsrs-works">How FSRS works</Link>
          </Button>
        </div>
      </section>
    </>
  )
}
