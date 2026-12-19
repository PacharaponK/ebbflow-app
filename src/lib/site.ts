import type { Locale } from './i18n'

export const SITE_COPY: Record<
  Locale,
  {
    ogLocale: string
    title: string
    description: string
    ogImageAlt: string
  }
> = {
  th: {
    ogLocale: 'th_TH',
    title: 'Ebbflow: แฟลชการ์ด FSRS ที่จัดตารางทบทวนก่อนที่คุณจะลืม',
    description:
      'Ebbflow คือแอปแฟลชการ์ดฟรีที่ขับเคลื่อนด้วยอัลกอริทึม FSRS เพื่อคาดการณ์ช่วงเวลาที่คุณกำลังจะลืมและจัดตารางทบทวนอย่างแม่นยำ',
    ogImageAlt: 'Ebbflow: จำได้มากขึ้น ทบทวนน้อยลง ระบบทบทวนแบบเว้นระยะด้วย FSRS',
  },
  en: {
    ogLocale: 'en_US',
    title: 'Ebbflow: FSRS flashcards scheduled right before you forget',
    description:
      'Ebbflow is a free, offline-first flashcard web app powered by FSRS that models your memory and schedules each review right before you forget.',
    ogImageAlt: 'Ebbflow: Remember more, review less with FSRS spaced repetition',
  },
}

export const SITE = {
  name: 'Ebbflow',
  url: import.meta.env.SITE_URL,
  locale: SITE_COPY.th.ogLocale,
  title: SITE_COPY.th.title,
  description: SITE_COPY.th.description,
  themeColor: { light: '#FAF1E6', dark: '#140B14' },
  ogImage: {
    path: '/og/default.png',
    alt: SITE_COPY.th.ogImageAlt,
    width: 1200,
    height: 630,
  },
} as const

export function siteCopy(locale: Locale) {
  return SITE_COPY[locale]
}

/** Absolute URL for a site path: "/" → "https://site/", "/a" → "https://site/a". */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const normalised = path.startsWith('/') ? path : `/${path}`
  return `${SITE.url}${normalised}`
}
