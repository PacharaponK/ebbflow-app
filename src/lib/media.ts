import { db, type EbbflowDB } from '@/db/db'
import { AUDIO_MIME, MAX_SOUND_BYTES, isMediaName, isSoundName } from './media-name'

export { isMediaName, isSoundName }

/**
 * Images in note fields (§6.5). A field stores `<img src="name.png">`, as Anki does; the
 * bytes live in the `media` table under that name, and cards show them through blob URLs.
 * Pasted or dropped images are named by a hash of their content, so the same image is
 * stored once however many cards use it.
 */

/** Image types the app stores, with the extension each one gets. */
const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
}

/** Larger files are refused before any work; larger results are refused after shrinking. */
const MAX_INPUT_BYTES = 20 * 1024 * 1024
const MAX_STORED_BYTES = 5 * 1024 * 1024

/** Photos are scaled down to this many pixels on their longer side. */
const MAX_DIMENSION = 1600

const IMG_SRC = /<img\b[^>]*?\ssrc="([^"]*)"[^>]*>/gi

/** `[sound:name]`, the way Anki writes a sound into a field; the name is checked apart. */
export const SOUND_REF = /\[sound:([^\]]*)\]/g

/** Names of the stored sounds a field plays, in order, without duplicates. */
export function soundNamesIn(html: string): string[] {
  const names = new Set<string>()
  for (const match of html.matchAll(SOUND_REF)) {
    const name = match[1]
    if (name && isSoundName(name)) names.add(name)
  }
  return [...names]
}

/** Names of the stored images and sounds a field's HTML uses, without duplicates. */
export function mediaNamesIn(html: string): string[] {
  const names = new Set<string>()
  for (const match of html.matchAll(IMG_SRC)) {
    const name = match[1]
    if (name && isMediaName(name)) names.add(name)
  }
  for (const name of soundNamesIn(html)) names.add(name)
  return [...names]
}

const PLAY_ICON =
  '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/></svg>'

/**
 * Turns each `[sound:name]` in sanitised HTML into a play button (`data-sound`), disabled
 * when the file is known to be missing. Names that are not stored-sound names stay as
 * text, so nothing but a checked name ever reaches the markup.
 */
export function renderSoundButtons(
  html: string,
  urls: ReadonlyMap<string, string | null>,
): string {
  return html.replace(SOUND_REF, (text, name: string) => {
    if (!isSoundName(name)) return text
    return urls.get(name) === null
      ? `<button type="button" class="sound-button" disabled title="ไม่พบไฟล์เสียง">${PLAY_ICON}<span class="sr-only">ไม่พบไฟล์เสียง</span></button>`
      : `<button type="button" class="sound-button" data-sound="${name}" title="เล่นเสียง">${PLAY_ICON}<span class="sr-only">เล่นเสียง</span></button>`
  })
}

let player: HTMLAudioElement | null = null
let queue: string[] = []
/** Bumped by every stop, so a file still loading for an older request is not played. */
let generation = 0

/** Stops whatever is playing and forgets what was queued. */
export function stopSounds(): void {
  generation++
  queue = []
  if (player) {
    player.pause()
    player.removeAttribute('src')
  }
}

/**
 * Plays stored sounds one after another, stopping anything already playing. Missing files
 * are skipped; a browser that blocks playing before the page is used stays silent.
 */
export function playSounds(names: readonly string[]): void {
  stopSounds()
  queue = [...names]
  void playNext()
}

async function playNext(): Promise<void> {
  const name = queue.shift()
  if (name === undefined || typeof Audio === 'undefined') return
  const current = generation
  const url = await getMediaUrl(name).catch(() => null)
  if (current !== generation) return
  if (!url) return playNext()
  if (!player) {
    player = new Audio()
    player.addEventListener('ended', () => void playNext())
  }
  player.src = url
  await player.play().catch(() => {
    queue = []
  })
}

/** True when the HTML contains an image. */
export function hasImage(html: string): boolean {
  return /<img\b/i.test(html)
}

/**
 * Points each `<img src="name">` at its blob URL. An image still loading loses its `src`
 * (so the browser never requests `name` from the server); a missing one becomes a note.
 * `urls` maps a name to its URL, or to null once the name is known to be missing.
 */
export function resolveMediaSrc(
  html: string,
  urls: ReadonlyMap<string, string | null>,
): string {
  return html.replace(IMG_SRC, (tag, name: string) => {
    const url = urls.get(name)
    if (url === null) return `<span data-media-missing="">[ไม่พบรูปภาพ ${name}]</span>`
    return url === undefined
      ? tag.replace(/\ssrc="[^"]*"/i, ' data-media-loading=""')
      : tag.replace(/\ssrc="[^"]*"/i, ` src="${url}"`)
  })
}

const urlCache = new Map<string, Promise<string | null>>()

/**
 * A blob URL for a stored image, or null if it is not stored. URLs are made once per name
 * and kept for the page's lifetime: cards come back to the same images often.
 */
export function getMediaUrl(
  name: string,
  database: EbbflowDB = db,
): Promise<string | null> {
  let pending = urlCache.get(name)
  if (!pending) {
    pending = database.media.get(name).then((asset) => {
      if (!asset) {
        urlCache.delete(name) // it may be added later (an import, another tab)
        return null
      }
      return URL.createObjectURL(asset.blob)
    })
    urlCache.set(name, pending)
  }
  return pending
}

export async function storeSound(file: File, database: EbbflowDB = db) {
  const ext = file.name.split('.').at(-1)?.toLowerCase() ?? ''
  const mime = AUDIO_MIME[ext]
  if (
    !isSoundName('sound.' + ext) ||
    !mime ||
    !file.size ||
    (file.type && !file.type.startsWith('audio/'))
  )
    throw new Error('เลือกรูปแบบเสียงที่รองรับ เช่น MP3, WAV หรือ OGG')
  if (file.size > MAX_SOUND_BYTES) throw new Error('ไฟล์เสียงใหญ่เกิน 10 MB')
  const name = (await sha256Hex(file)).slice(0, 32) + '.' + ext
  await database.media.put({ id: name, name, mime, blob: file.slice(0, file.size, mime) })
  return name
}

export async function cleanUnusedMedia(database: EbbflowDB = db, now = Date.now()) {
  const unused = await database.transaction(
    'rw',
    database.notes,
    database.media,
    async () => {
      const candidates = new Set(await database.media.toCollection().primaryKeys())
      await database.notes.each((note) => {
        // Keep files through the undo window.
        if (note.deletedAt !== undefined && note.deletedAt < now - 60000) return
        for (const html of Object.values(note.fields))
          for (const name of mediaNamesIn(html)) candidates.delete(name)
      })
      await database.media.bulkDelete([...candidates])
      return candidates
    },
  )
  for (const name of unused) {
    const cached = urlCache.get(name)
    urlCache.delete(name)
    const url = await cached
    if (url) URL.revokeObjectURL(url)
  }
  return unused.size
}

async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Scales a large JPEG or PNG down to `MAX_DIMENSION`. Other types (GIFs may be animated,
 * SVGs have no pixels) and browsers without image decoding keep the original.
 */
async function shrinkImage(blob: Blob): Promise<Blob> {
  if (blob.type !== 'image/jpeg' && blob.type !== 'image/png') return blob
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined')
    return blob

  const bitmap = await createImageBitmap(blob)
  try {
    const scale = MAX_DIMENSION / Math.max(bitmap.width, bitmap.height)
    if (scale >= 1) return blob
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')
    if (!context) return blob
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const smaller = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, blob.type, 0.85),
    )
    return smaller && smaller.size < blob.size ? smaller : blob
  } finally {
    bitmap.close()
  }
}

/**
 * Stores an image file and returns the name to put in `src`. Throws a message for the user
 * when the file is not a supported image or is too large.
 */
export async function storeImage(file: Blob, database: EbbflowDB = db): Promise<string> {
  const extension = IMAGE_TYPES[file.type]
  if (!extension) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ PNG, JPG, GIF, WebP, AVIF และ SVG')
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('รูปภาพใหญ่เกิน 20 MB')
  }

  const blob = await shrinkImage(file)
  if (blob.size > MAX_STORED_BYTES) {
    throw new Error('รูปภาพใหญ่เกิน 5 MB ลองย่อขนาดก่อนแล้วใส่ใหม่')
  }

  const name = `${(await sha256Hex(blob)).slice(0, 32)}.${extension}`
  if (!(await database.media.get(name))) {
    await database.media.put({ id: name, name, blob, mime: blob.type })
  }
  return name
}
