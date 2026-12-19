import type { JsonLd } from '@/components/Seo'
import { type Locale, marketingPath } from './i18n'
import { absoluteUrl, SITE, siteCopy } from './site'

const ORGANIZATION_ID = `${SITE.url}/#organization`
const WEBSITE_ID = `${SITE.url}/#website`

export function organizationSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE.name,
    url: absoluteUrl('/'),
    logo: absoluteUrl('/icons/icon-512.png'),
  }
}

export function websiteSchema(locale: Locale = 'th'): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE.name,
    url: absoluteUrl(marketingPath('/', locale)),
    description: siteCopy(locale).description,
    inLanguage: locale,
    publisher: { '@id': ORGANIZATION_ID },
  }
}

export function webApplicationSchema(locale: Locale = 'th'): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE.name,
    url: absoluteUrl('/app'),
    description: siteCopy(locale).description,
    inLanguage: ['th', 'en'],
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any (runs in a web browser)',
    browserRequirements: 'Requires JavaScript and IndexedDB.',
    publisher: { '@id': ORGANIZATION_ID },
  }
}

export function faqSchema(items: { question: string; answer: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  }
}

export function articleSchema(args: {
  path: string
  headline: string
  description: string
  imagePath: string
  datePublished: string
  dateModified: string
  locale?: Locale
}): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: args.headline,
    description: args.description,
    image: absoluteUrl(args.imagePath),
    datePublished: args.datePublished,
    dateModified: args.dateModified,
    inLanguage: args.locale ?? 'th',
    mainEntityOfPage: absoluteUrl(args.path),
    author: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
    isPartOf: { '@id': WEBSITE_ID },
  }
}

export function breadcrumbSchema(items: { name: string; path: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}
