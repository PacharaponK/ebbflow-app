// Unit tests share the app's TypeScript config, which leaves out Node's types so app code
// cannot use Node by accident. media.test.tsx needs Node's File (see there); declare just it.
declare module 'node:buffer' {
  export const File: typeof globalThis.File
}
