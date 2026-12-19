import { type Locale, useLocale } from '@/lib/i18n'
import { absoluteUrl, SITE, siteCopy } from '@/lib/site'

export type JsonLd = Record<string, unknown>

export interface SeoProps {
  /** Page title. Suffixed with " · Ebbflow" unless `fullTitle` is set. */
  title: string
  fullTitle?: boolean
  description: string
  /** Canonical path, e.g. "/how-fsrs-works". Omit for pages that should not be indexed. */
  path?: string
  /** Keep the page out of search results (app screens, 404). */
  noindex?: boolean
  locale?: Locale
  /** Alternate language paths for public indexable pages (emits hreflang links). */
  alternates?: { th: string; en: string }
  ogType?: 'website' | 'article'
  image?: { path: string; alt: string; width: number; height: number }
  article?: { publishedTime: string; modifiedTime: string; section?: string }
  jsonLd?: JsonLd | JsonLd[]
}

/**
 * Per-page document metadata. React 19 hoists <title>, <meta> and <link> into <head>,
 * both in the prerendered HTML and on client-side navigation.
 */
export function Seo({
  title,
  fullTitle = false,
  description,
  path,
  noindex = false,
  locale: localeProp,
  alternates,
  ogType = 'website',
  image,
  article,
  jsonLd,
}: SeoProps) {
  const activeLocale = useLocale()
  const locale = localeProp ?? activeLocale
  const copy = siteCopy(locale)
  const resolvedImage = image ?? {
    ...SITE.ogImage,
    alt: copy.ogImageAlt,
  }
  const documentTitle = fullTitle ? title : `${title} · ${SITE.name}`
  const url = path ? absoluteUrl(path) : undefined
  const imageUrl = absoluteUrl(resolvedImage.path)
  const schemas = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : []

  return (
    <>
      <title>{documentTitle}</title>
      <meta name="description" content={description} />
      {noindex ? (
        <meta name="robots" content="noindex" />
      ) : (
        <meta
          name="robots"
          content="index, follow, max-image-preview:large, max-snippet:-1"
        />
      )}
      {url && !noindex && <link rel="canonical" href={url} />}
      {alternates && !noindex && (
        <>
          <link rel="alternate" hrefLang="th" href={absoluteUrl(alternates.th)} />
          <link rel="alternate" hrefLang="en" href={absoluteUrl(alternates.en)} />
          <link rel="alternate" hrefLang="x-default" href={absoluteUrl(alternates.th)} />
        </>
      )}

      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content={copy.ogLocale} />
      {alternates && (
        <meta
          property="og:locale:alternate"
          content={locale === 'en' ? 'th_TH' : 'en_US'}
        />
      )}
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={documentTitle} />
      <meta property="og:description" content={description} />
      {url && <meta property="og:url" content={url} />}
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:width" content={String(resolvedImage.width)} />
      <meta property="og:image:height" content={String(resolvedImage.height)} />
      <meta property="og:image:alt" content={resolvedImage.alt} />
      {article && (
        <>
          <meta property="article:published_time" content={article.publishedTime} />
          <meta property="article:modified_time" content={article.modifiedTime} />
          {article.section && (
            <meta property="article:section" content={article.section} />
          )}
        </>
      )}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={documentTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageUrl} />
      <meta name="twitter:image:alt" content={resolvedImage.alt} />

      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          // JSON.stringify output is safe in a script tag once "<" is escaped.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, '\\u003c'),
          }}
        />
      ))}
    </>
  )
}
