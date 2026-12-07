import { absoluteUrl, SITE } from '@/lib/site'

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
  ogType = 'website',
  image = SITE.ogImage,
  article,
  jsonLd,
}: SeoProps) {
  const documentTitle = fullTitle ? title : `${title} · ${SITE.name}`
  const url = path ? absoluteUrl(path) : undefined
  const imageUrl = absoluteUrl(image.path)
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

      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content={SITE.locale} />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={documentTitle} />
      <meta property="og:description" content={description} />
      {url && <meta property="og:url" content={url} />}
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:width" content={String(image.width)} />
      <meta property="og:image:height" content={String(image.height)} />
      <meta property="og:image:alt" content={image.alt} />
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
      <meta name="twitter:image:alt" content={image.alt} />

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
