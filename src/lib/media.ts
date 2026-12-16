import { db, type EbbflowDB } from '@/db/db'
import { isMediaName } from './media-name'

export { isMediaName }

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

/** Names of the stored images a field's HTML uses, without duplicates. */
export function mediaNamesIn(html: string): string[] {
  const names = new Set<string>()
  for (const match of html.matchAll(IMG_SRC)) {
    const name = match[1]
    if (name && isMediaName(name)) names.add(name)
  }
  return [...names]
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
