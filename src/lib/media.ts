import { db, type EbbflowDB } from '@/db/db'
import { t } from './i18n'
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
      ? `<button type="button" class="sound-button" disabled title="${t('ไม่พบไฟล์เสียง', 'Audio file not found')}">${PLAY_ICON}<span class="sr-only">${t('ไม่พบไฟล์เสียง', 'Audio file not found')}</span></button>`
      : `<button type="button" class="sound-button" data-sound="${name}" title="${t('เล่นเสียง', 'Play audio')}">${PLAY_ICON}<span class="sr-only">${t('เล่นเสียง', 'Play audio')}</span></button>`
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
    if (url === null)
      return `<span data-media-missing="">[${t('ไม่พบรูปภาพ', 'Image not found')} ${name}]</span>`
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

/**
 * The extension a sound type gets, for files without a usable extension: phones often
 * name a picked file by number only ("1000012345"), and report types like `audio/x-m4a`.
 */
const SOUND_TYPE_EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'application/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mp4a-latm': 'm4a',
  'audio/aac': 'aac',
  'audio/x-aac': 'aac',
  'audio/aacp': 'aac',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
  'audio/webm': 'webm',
}

/** A file's extension, lower case, or '' when its name has none. */
function extensionOf(file: Blob): string {
  const name = 'name' in file && typeof file.name === 'string' ? file.name : ''
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

/** A blob's type without parameters (`audio/webm;codecs=opus` → `audio/webm`). */
function baseType(file: Blob): string {
  return file.type.split(';')[0]!.trim().toLowerCase()
}

export async function storeSound(file: File, database: EbbflowDB = db) {
  const fromName = extensionOf(file)
  const ext = AUDIO_MIME[fromName]
    ? fromName
    : (SOUND_TYPE_EXTENSIONS[baseType(file)] ?? '')
  const mime = AUDIO_MIME[ext]
  if (
    !mime ||
    !isSoundName('sound.' + ext) ||
    !file.size ||
    /^(image|text)\//.test(file.type)
  )
    throw new Error(
      t(
        'เลือกรูปแบบเสียงที่รองรับ เช่น MP3, M4A, WAV หรือ OGG',
        'Choose a supported audio format such as MP3, M4A, WAV, or OGG',
      ),
    )
  if (file.size > MAX_SOUND_BYTES)
    throw new Error(t('ไฟล์เสียงใหญ่เกิน 10 MB', 'Audio file exceeds 10 MB'))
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

/** Image types by extension, for files that come without a type. */
const EXTENSION_IMAGE_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
}

/** A decoded image, ready to draw on a canvas; `close` frees it. */
interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  close: () => void
}

/**
 * Decodes an image, or returns null when the browser cannot. `createImageBitmap` comes
 * first; an `<img>` is the fallback, for phones where that fails on a large photo.
 */
async function decodeImage(blob: Blob): Promise<DecodedImage | null> {
  if (typeof document === 'undefined') return null
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      }
    } catch {
      // Try the <img> below.
    }
  }
  if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function')
    return null
  const image = new Image()
  if (typeof image.decode !== 'function') return null
  const url = URL.createObjectURL(blob)
  try {
    image.src = url
    await image.decode()
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    }
  } catch {
    URL.revokeObjectURL(url)
    return null
  }
}

/**
 * Draws the image again as `type`, at most `MAX_DIMENSION` pixels on its longer side.
 * With `onlyIfLarger`, an image already small enough is left alone. Null when the image
 * cannot be decoded or drawn (or was small enough).
 */
async function redrawImage(
  blob: Blob,
  type: string,
  onlyIfLarger: boolean,
): Promise<Blob | null> {
  const image = await decodeImage(blob)
  if (!image) return null
  try {
    if (!image.width || !image.height) return null
    const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height))
    if (onlyIfLarger && scale >= 1) return null
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')
    if (!context) return null
    if (type === 'image/jpeg') {
      // JPEG has no transparency: give see-through parts a white background, not black.
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.drawImage(image.source, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85))
  } catch {
    return null
  } finally {
    image.close()
  }
}

/**
 * Scales a large JPEG or PNG down to `MAX_DIMENSION`. Other types (GIFs may be animated,
 * SVGs have no pixels) and images the browser cannot redraw keep the original.
 */
async function shrinkImage(blob: Blob): Promise<Blob> {
  if (blob.type !== 'image/jpeg' && blob.type !== 'image/png') return blob
  const smaller = await redrawImage(blob, blob.type, true)
  return smaller && smaller.size < blob.size ? smaller : blob
}

/**
 * Stores an image file and returns the name to put in `src`. Throws a message for the user
 * when the file is not a supported image or is too large. Phone photos in other types
 * (HEIC, BMP) are turned into JPEG when the browser can open them.
 */
export async function storeImage(file: Blob, database: EbbflowDB = db): Promise<string> {
  const type = baseType(file) || (EXTENSION_IMAGE_TYPES[extensionOf(file)] ?? '')
  if (!type.startsWith('image/')) {
    throw new Error(
      t(
        'รองรับเฉพาะไฟล์รูปภาพ PNG, JPG, GIF, WebP, AVIF และ SVG',
        'Only PNG, JPG, GIF, WebP, AVIF, and SVG images are supported',
      ),
    )
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(t('รูปภาพใหญ่เกิน 20 MB', 'Image file exceeds 20 MB'))
  }

  let blob: Blob
  if (IMAGE_TYPES[type]) {
    blob = await shrinkImage(file.type === type ? file : file.slice(0, file.size, type))
  } else {
    const jpeg = await redrawImage(file, 'image/jpeg', false)
    if (!jpeg)
      throw new Error(
        t(
          'เปิดรูปนี้ไม่ได้ ลองเลือกรูปแบบ JPG หรือ PNG',
          'Could not open this image. Try JPG or PNG.',
        ),
      )
    blob = jpeg
  }
  if (blob.size > MAX_STORED_BYTES) {
    throw new Error(
      t(
        'รูปภาพใหญ่เกิน 5 MB ลองย่อขนาดก่อนแล้วใส่ใหม่',
        'Image exceeds 5 MB. Resize it and try again.',
      ),
    )
  }

  const name = `${(await sha256Hex(blob)).slice(0, 32)}.${IMAGE_TYPES[blob.type]}`
  if (!(await database.media.get(name))) {
    await database.media.put({ id: name, name, blob, mime: blob.type })
  }
  return name
}
