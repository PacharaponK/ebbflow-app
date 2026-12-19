import { File as NodeFile } from 'node:buffer'
import { render, screen, waitFor } from '@testing-library/react'
import { RichContent } from '@/components/RichContent'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { buildBackupPayload } from '@/lib/backup'
import { isBlankHtml, previewText, sanitizeHtml } from '@/lib/html'
import {
  isMediaName,
  mediaNamesIn,
  resolveMediaSrc,
  storeImage,
  storeSound,
  cleanUnusedMedia,
} from '@/lib/media'

/**
 * Test files are Node's: jsdom's Blob does not survive fake-indexeddb's copy, and the URL
 * in scope is Node's, whose createObjectURL takes only Node blobs. Browsers have neither gap.
 */
function file(parts: BlobPart[], name: string, type: string): File {
  return new NodeFile(parts, name, { type }) as unknown as File
}

const PNG = () => file([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], 'a.png', 'image/png')

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('image names and sanitising', () => {
  it('accepts plain stored file names only', () => {
    expect(isMediaName('3f2a9c.png')).toBe(true)
    expect(isMediaName('paste-123 copy.JPG')).toBe(true)
    expect(isMediaName('https://example.com/a.png')).toBe(false)
    expect(isMediaName('data:image/png;base64,AAAA')).toBe(false)
    expect(isMediaName('../secret.png')).toBe(false)
    expect(isMediaName('a.png?x=1')).toBe(false)
    expect(isMediaName('.hidden.png')).toBe(false)
    expect(isMediaName('notes.txt')).toBe(false)
  })

  it('keeps stored images and drops web, data and other sources', () => {
    expect(sanitizeHtml('<p><img src="a.png" alt="cat" onerror="x()"></p>')).toBe(
      '<p><img src="a.png" alt="cat"></p>',
    )
    expect(sanitizeHtml('<p>x<img src="https://evil.test/a.png"></p>')).toBe('<p>x</p>')
    expect(sanitizeHtml('<p><img src="data:image/png;base64,AAAA"></p>')).toBe('<p></p>')
    expect(sanitizeHtml('<p><img></p>')).toBe('<p></p>')
    expect(sanitizeHtml('<span src="a.png">t</span>')).toBe('<span>t</span>')
  })

  it('counts an image as content and names it in previews', () => {
    expect(isBlankHtml('<p><img src="a.png"></p>')).toBe(false)
    expect(isBlankHtml('<p><img src="https://x.test/a.png"></p>')).toBe(true)
    expect(previewText('<p><img src="a.png"></p>')).toBe('(รูปภาพ)')
    expect(previewText('<p>Heart <img src="a.png"></p>')).toBe('Heart (รูปภาพ)')
  })

  it('points images at blob URLs, hides ones still loading and flags missing ones', () => {
    const html = '<p><img src="a.png"><img src="b.png" alt=""><img src="c.png"></p>'
    expect(mediaNamesIn(html + html)).toEqual(['a.png', 'b.png', 'c.png'])
    const urls = new Map([
      ['a.png', 'blob:x/1'],
      ['c.png', null],
    ])
    expect(resolveMediaSrc(html, urls)).toBe(
      '<p><img src="blob:x/1"><img data-media-loading="" alt="">' +
        '<span data-media-missing="">[ไม่พบรูปภาพ c.png]</span></p>',
    )
  })
})

it('cleans orphaned media, retaining references during undo and on shared notes', async () => {
  const now = Date.now()
  const deck = await createDeck({ name: 'Audio' })
  const sound = await storeSound(file(['test'], 'sound.mp3', 'audio/mpeg'))
  const image = await storeImage(PNG())
  const { note } = await createNote({
    type: 'basic',
    deckId: deck.id,
    front: `[sound:${sound}]`,
    back: `<img src="${image}">`,
  })
  await createNote({
    type: 'basic',
    deckId: deck.id,
    front: `[sound:${sound}]`,
    back: 'shared',
  })
  await db.notes.update(note.id, { deletedAt: now })
  expect(await cleanUnusedMedia(db, now + 5000)).toBe(0)
  expect(await cleanUnusedMedia(db, now + 61000)).toBe(1)
  expect(await db.media.toCollection().primaryKeys()).toEqual([sound])
  await expect(storeSound(file(['bad'], 'a.png', 'image/png'))).rejects.toThrow(/เสียง/)
})

describe('storing images', () => {
  it('names images by content and stores each once', async () => {
    const first = await storeImage(PNG())
    const again = await storeImage(PNG())
    expect(first).toMatch(/^[0-9a-f]{32}\.png$/)
    expect(again).toBe(first)
    expect(await db.media.count()).toBe(1)
    const stored = await db.media.get(first)
    expect(stored).toMatchObject({ name: first, mime: 'image/png' })
  })

  it('refuses files that are not supported images or are too large', async () => {
    await expect(storeImage(file(['x'], 'a.txt', 'text/plain'))).rejects.toThrow(
      'รองรับเฉพาะไฟล์รูปภาพ',
    )
    await expect(
      storeImage(file([new Uint8Array(21 * 1024 * 1024)], 'big.gif', 'image/gif')),
    ).rejects.toThrow('ใหญ่เกิน 20 MB')
    await expect(
      storeImage(file([new Uint8Array(6 * 1024 * 1024)], 'big.gif', 'image/gif')),
    ).rejects.toThrow('ใหญ่เกิน 5 MB')
    expect(await db.media.count()).toBe(0)
  })

  it('takes phone photos that come without a type, and explains ones it cannot open', async () => {
    const name = await storeImage(
      file([new Uint8Array([255, 216, 255, 1, 2])], 'IMG_0042.JPG', ''),
    )
    expect(name).toMatch(/^[0-9a-f]{32}\.jpg$/)
    expect(await db.media.get(name)).toMatchObject({ mime: 'image/jpeg' })
    // A HEIC photo is redrawn as JPEG where the browser can open it; here it cannot.
    await expect(storeImage(file(['x'], 'IMG_0043.HEIC', 'image/heic'))).rejects.toThrow(
      'เปิดรูปนี้ไม่ได้',
    )
  })

  it('saves an image-only side and shows it on the card', async () => {
    const name = await storeImage(PNG())
    const deck = await createDeck({ name: 'Anatomy' })
    const { note } = await createNote({
      deckId: deck.id,
      type: 'basic',
      front: `<p><img src="${name}"></p>`,
      back: '<p>Heart</p>',
    })
    expect(note.fields.Front).toBe(`<p><img src="${name}"></p>`)

    render(<RichContent data-testid="field" html={note.fields.Front ?? ''} />)
    const field = screen.getByTestId('field')
    await waitFor(() =>
      expect(field.querySelector('img')?.getAttribute('src')).toMatch(/^blob:/),
    )
  })

  it('shows a note instead of a missing image', async () => {
    render(<RichContent data-testid="field" html='<p><img src="gone.png"></p>' />)
    expect(await screen.findByText('[ไม่พบรูปภาพ gone.png]')).toBeInTheDocument()
  })

  it('puts the images that notes use into the backup', async () => {
    const used = await storeImage(PNG())
    await storeImage(file(['GIF89a'], 'b.gif', 'image/gif')) // unused
    const deck = await createDeck({ name: 'Anatomy' })
    await createNote({
      deckId: deck.id,
      type: 'basic',
      front: `<p><img src="${used}"></p>`,
      back: '<p>Heart</p>',
    })

    const payload = await buildBackupPayload()
    expect(payload.version).toBe(3)
    expect(payload.media).toEqual([
      { name: used, mime: 'image/png', data: btoa('\x89PNG\x01\x02\x03') },
    ])
  })
})

describe('storing sounds from a phone', () => {
  it('uses the type when the name has no extension', async () => {
    const name = await storeSound(file(['rec'], '1000012345', 'audio/x-m4a'))
    expect(name).toMatch(/^[0-9a-f]{32}\.m4a$/)
    expect(await db.media.get(name)).toMatchObject({ mime: 'audio/mp4' })
    expect(await storeSound(file(['webm'], 'voice', 'audio/webm;codecs=opus'))).toMatch(
      /\.webm$/,
    )
  })

  it('trusts a sound extension over an odd type', async () => {
    expect(await storeSound(file(['m4a'], 'Recording.m4a', 'video/mp4'))).toMatch(
      /\.m4a$/,
    )
    expect(await storeSound(file(['ogg'], 'note.opus', ''))).toMatch(/\.opus$/)
  })

  it('still refuses what is not a sound', async () => {
    await expect(storeSound(file(['x'], 'clip', 'video/mp4'))).rejects.toThrow(/เสียง/)
    await expect(storeSound(file(['x'], 'a.mp3', 'text/plain'))).rejects.toThrow(/เสียง/)
    await expect(storeSound(file([], 'empty.mp3', 'audio/mpeg'))).rejects.toThrow(/เสียง/)
  })
})
