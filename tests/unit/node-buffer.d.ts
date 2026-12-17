// Unit tests share the app's TypeScript config, which leaves out Node's types so app code
// cannot use Node by accident. media.test.tsx needs Node's File and restore.test.ts its Blob
// (see there), and the Anki fixtures zstd; declare just those.
declare module 'node:buffer' {
  export const File: typeof globalThis.File
  export const Blob: typeof globalThis.Blob
}

declare module 'node:zlib' {
  export function zstdCompressSync(data: Uint8Array): Uint8Array
}
