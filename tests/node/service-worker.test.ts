import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shouldPrecache, writeServiceWorker } from '../../service-worker.config.ts'

describe('shouldPrecache', () => {
  it('keeps code, styles, the Anki reader and the fonts the app shows', () => {
    const kept = [
      'entry.client-abc.js',
      'app-abc.css',
      'sql-wasm-abc.wasm',
      'KaTeX_Main-Regular-abc.woff2',
      'anuphan-thai-wght-normal-abc.woff2',
      'google-sans-latin-ext-wght-normal-abc.woff2',
      'google-sans-symbols-wght-normal-abc.woff2',
    ]
    expect(kept.filter(shouldPrecache)).toEqual(kept)
  })

  it('leaves other scripts and older font formats to the browser', () => {
    const left = [
      'google-sans-arabic-wght-normal-abc.woff2',
      'KaTeX_Main-Regular-abc.woff',
      'KaTeX_Main-Regular-abc.ttf',
    ]
    expect(left.filter(shouldPrecache)).toEqual([])
  })
})

describe('writeServiceWorker', () => {
  const template = `const VERSION = '__VERSION__'\nconst PRECACHE = /* PRECACHE */ []\n`

  async function fakeBuild() {
    const dir = await mkdtemp(path.join(tmpdir(), 'ebbflow-sw-'))
    const files: Record<string, string> = {
      'index.html': 'home',
      'how-fsrs-works/index.html': 'guide',
      'en/index.html': 'home-en',
      'en/how-fsrs-works/index.html': 'guide-en',
      '__spa-fallback.html': 'shell',
      'offline.html': 'offline',
      'manifest.webmanifest': '{}',
      'favicon.svg': '<svg/>',
      'icons/icon-192.png': 'a',
      'icons/icon-512.png': 'b',
      'icons/apple-touch-icon.png': 'c',
      'assets/entry-abc.js': 'code',
      'assets/google-sans-arabic-wght-normal-abc.woff2': 'font',
      'sw-template.js': template,
    }
    for (const [name, content] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, name)), { recursive: true })
      await writeFile(path.join(dir, name), content)
    }
    return dir
  }

  it('lists the pages and files, with a version that follows their content', async () => {
    const dir = await fakeBuild()
    const source = path.join(dir, 'sw-template.js')
    const first = await writeServiceWorker(dir, source)
    const worker = await readFile(path.join(dir, 'sw.js'), 'utf8')
    expect(worker).toContain(`const VERSION = "${first.version}"`)
    for (const url of [
      '"/"',
      '"/how-fsrs-works"',
      '"/en"',
      '"/en/how-fsrs-works"',
      '"/__spa-fallback.html"',
      '"/assets/entry-abc.js"',
    ]) {
      expect(worker).toContain(url)
    }
    expect(worker).not.toContain('arabic')
    expect(first.files).toBe(12)

    expect((await writeServiceWorker(dir, source)).version).toBe(first.version)
    await writeFile(path.join(dir, '__spa-fallback.html'), 'new shell')
    expect((await writeServiceWorker(dir, source)).version).not.toBe(first.version)
  })

  it('stops the build when the template loses a placeholder', async () => {
    const dir = await fakeBuild()
    const source = path.join(dir, 'sw-template.js')
    await writeFile(source, 'const VERSION = 1\n')
    await expect(writeServiceWorker(dir, source)).rejects.toThrow('placeholder')
  })
})
