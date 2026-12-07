// Renders social preview images (Open Graph / Twitter) and app icons into public/ using
// Playwright, so they use the real fonts and palette. Re-run after changing copy or branding:
//   npm run images
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
// Fonts are inlined as data: URLs; pages created with setContent cannot load file:// URLs.
const font = async (pkg, file) => {
  const bytes = await readFile(
    path.join(root, 'node_modules', '@fontsource-variable', pkg, 'files', file),
  )
  return `data:font/woff2;base64,${bytes.toString('base64')}`
}

const C = {
  bg: '#F7F6F2',
  ink: '#141413',
  muted: '#6A675F',
  accent: '#1B4D7A',
  border: '#E2DFD7',
}

const fontFaces = `
  @font-face { font-family: Newsreader; src: url(${await font('newsreader', 'newsreader-latin-opsz-normal.woff2')}); font-weight: 200 800; }
  @font-face { font-family: Newsreader; font-style: italic; src: url(${await font('newsreader', 'newsreader-latin-opsz-italic.woff2')}); font-weight: 200 800; }
  @font-face { font-family: Inter; src: url(${await font('inter', 'inter-latin-wght-normal.woff2')}); font-weight: 100 900; }
  @font-face { font-family: JetBrains; src: url(${await font('jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2')}); font-weight: 100 800; }
  * { margin: 0; box-sizing: border-box; }
  body { background: ${C.bg}; color: ${C.ink}; font-family: Inter; -webkit-font-smoothing: antialiased; }
`

const mark = (width, stroke = 1.6) => `
  <svg width="${width}" viewBox="0 0 20 14" fill="none">
    <path d="M1.5 5.2C4.2 1.8 7.5 1.8 10 5.2C12.5 8.6 15.8 8.6 18.5 5.2" stroke="${C.ink}" stroke-width="${stroke}" stroke-linecap="round"/>
    <path d="M1.5 9.8C4.2 6.4 7.5 6.4 10 9.8C12.5 13.2 15.8 13.2 18.5 9.8" stroke="${C.accent}" stroke-width="${stroke}" stroke-linecap="round"/>
  </svg>`

// A sawtooth forgetting curve for the OG background (decorative).
function sawtooth() {
  const decay = 0.1542
  const factor = Math.pow(0.9, -1 / decay) - 1
  const R = (t, s) => Math.pow(1 + (factor * t) / s, -decay)
  const stabilities = [2, 5, 12, 28]
  const total = stabilities.reduce((a, b) => a + b, 0)
  const x = (d) => 720 + (d / total) * 420
  const y = (r) => 90 + ((1 - r) / 0.45) * 230
  let d = ''
  let start = 0
  const reviews = []
  for (const s of stabilities) {
    for (let t = 0; t <= s; t += 0.25)
      d += `${d ? 'L' : 'M'}${x(start + t).toFixed(1)},${y(R(t, s)).toFixed(1)} `
    start += s
    reviews.push([x(start).toFixed(1), y(0.9).toFixed(1)])
    if (start < total) d += `L${x(start).toFixed(1)},${y(1).toFixed(1)} `
  }
  reviews.pop()
  let unreviewed = ''
  for (let t = 0; t <= total; t += 0.25)
    unreviewed += `${unreviewed ? 'L' : 'M'}${x(t).toFixed(1)},${y(R(t, 2)).toFixed(1)} `
  return `
    <svg width="1200" height="630" style="position:absolute;inset:0">
      <line x1="720" x2="1140" y1="${y(0.9)}" y2="${y(0.9)}" stroke="${C.accent}" stroke-dasharray="6 6" opacity=".8"/>
      <path d="${unreviewed}" fill="none" stroke="#9C988E" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>
      ${reviews.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="7" fill="${C.accent}"/>`).join('')}
    </svg>`
}

const og = ({ eyebrow, title, subtitle }) => `
  <html><head><style>${fontFaces}</style></head>
  <body style="width:1200px;height:630px;position:relative;overflow:hidden">
    ${sawtooth()}
    <div style="position:absolute;inset:72px 80px;display:flex;flex-direction:column;justify-content:space-between">
      <div style="display:flex;align-items:center;gap:16px;font-family:Newsreader;font-size:40px;font-weight:500;letter-spacing:-.02em">
        ${mark(48, 1.7)}<span>ebbflow</span>
      </div>
      <div style="max-width:640px">
        <p style="font-family:JetBrains;font-size:20px;color:${C.accent};margin-bottom:20px">${eyebrow}</p>
        <h1 style="font-family:Newsreader;font-weight:400;font-size:76px;line-height:1.02;letter-spacing:-.025em">${title}</h1>
        <p style="margin-top:24px;font-size:26px;line-height:1.35;color:${C.muted}">${subtitle}</p>
      </div>
    </div>
  </body></html>`

const icon = ({ size, padding }) => `
  <html><head><style>${fontFaces}</style></head>
  <body style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:${C.bg}">
    ${mark(Math.round(size * (1 - 2 * padding)), 1.7)}
  </body></html>`

const outputs = [
  {
    file: 'public/og/default.png',
    width: 1200,
    height: 630,
    html: og({
      eyebrow: 'Spaced repetition · FSRS',
      title: 'Remember more.<br><em style="color:${C.accent}">Review less.</em>',
      subtitle: 'Flashcards scheduled just before you would forget.',
    }),
  },
  {
    file: 'public/og/how-fsrs-works.png',
    width: 1200,
    height: 630,
    html: og({
      eyebrow: 'Guide',
      title: 'How FSRS works',
      subtitle:
        'Difficulty, stability and retrievability: the memory model behind modern spaced repetition.',
    }),
  },
  // Icons keep the mark inside the central 80% "safe zone", so they also work as maskable icons.
  {
    file: 'public/icons/icon-512.png',
    width: 512,
    height: 512,
    html: icon({ size: 512, padding: 0.2 }),
  },
  {
    file: 'public/icons/icon-192.png',
    width: 192,
    height: 192,
    html: icon({ size: 192, padding: 0.2 }),
  },
  {
    file: 'public/icons/apple-touch-icon.png',
    width: 180,
    height: 180,
    html: icon({ size: 180, padding: 0.18 }),
  },
]

const browser = await chromium.launch()
try {
  for (const out of outputs) {
    const page = await browser.newPage({
      viewport: { width: out.width, height: out.height },
    })
    await page.setContent(out.html, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const file = path.join(root, out.file)
    await mkdir(path.dirname(file), { recursive: true })
    await page.screenshot({ path: file, type: 'png' })
    await page.close()
    console.log(`wrote ${out.file}`)
  }
} finally {
  await browser.close()
}
