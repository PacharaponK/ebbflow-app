export const SITE = {
  name: 'Ebbflow',
  url: import.meta.env.SITE_URL,
  locale: 'en_US',
  title: 'Ebbflow: FSRS flashcards that schedule reviews before you forget',
  description:
    'Ebbflow is a free, local-first flashcard app built on FSRS, a modern spaced repetition algorithm that predicts when you are about to forget each card and schedules the review just in time.',
  themeColor: { light: '#FAF1E6', dark: '#140B14' },
  ogImage: {
    path: '/og/default.png',
    alt: 'Ebbflow: remember more, review less. Spaced repetition powered by FSRS.',
    width: 1200,
    height: 630,
  },
} as const

/** Absolute URL for a site path: "/" → "https://site/", "/a" → "https://site/a". */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const normalised = path.startsWith('/') ? path : `/${path}`
  return `${SITE.url}${normalised}`
}
