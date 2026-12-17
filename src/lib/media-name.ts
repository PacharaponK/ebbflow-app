/**
 * A stored image's file name: a plain name with an image extension. No scheme, folder,
 * query, quotes or `&`, so an `<img src>` that passes can only point into the media table,
 * never at the web or a `data:` URL. Kept free of imports: the sanitiser (`html.ts`) uses
 * it, and the media module depends on the database, which depends on the sanitiser.
 */
const MEDIA_NAME =
  /^(?!\.)[^/\\:?#"'<>&\s][^/\\:?#"'<>&]*\.(?:png|jpe?g|gif|webp|avif|svg|bmp)$/i

export function isMediaName(src: string): boolean {
  return MEDIA_NAME.test(src)
}

/**
 * A stored sound's file name, as `[sound:name]` in a field (Anki's way of writing it): a
 * plain name with an audio extension, under the same rules as image names.
 */
export const AUDIO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  webm: 'audio/webm',
}

/** Larger sound files (long recordings, whole lectures) are left out. */
export const MAX_SOUND_BYTES = 10 * 1024 * 1024

const SOUND_NAME =
  /^(?!\.)[^/\\:?#"'<>&\s[\]][^/\\:?#"'<>&[\]]*\.(?:mp3|ogg|oga|opus|wav|m4a|aac|flac|webm)$/i

export function isSoundName(name: string): boolean {
  return SOUND_NAME.test(name)
}
