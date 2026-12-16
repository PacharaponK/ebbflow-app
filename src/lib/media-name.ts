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
