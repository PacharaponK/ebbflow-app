export const SITE = {
  name: 'Ebbflow',
  url: import.meta.env.SITE_URL,
  locale: 'th_TH',
  title: 'Ebbflow: แฟลชการ์ด FSRS ที่จัดตารางทบทวนก่อนที่คุณจะลืม',
  description:
    'Ebbflow คือแอปแฟลชการ์ดฟรีแบบ local-first ที่ขับเคลื่อนด้วยอัลกอริทึม FSRS เพื่อคาดการณ์ช่วงเวลาที่คุณกำลังจะลืมและจัดตารางทบทวนอย่างแม่นยำ',
  themeColor: { light: '#FAF1E6', dark: '#140B14' },
  ogImage: {
    path: '/og/default.png',
    alt: 'Ebbflow: จำได้มากขึ้น ทบทวนน้อยลง ระบบทบทวนแบบเว้นระยะด้วย FSRS',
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
