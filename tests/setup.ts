import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})

// jsdom has no layout. ProseMirror (TipTap) measures text for selection and scrolling, so
// give it empty geometry instead of missing functions.
const emptyRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList
const emptyRect = () => new DOMRect(0, 0, 0, 0)

if (typeof document !== 'undefined') {
  for (const proto of [Range.prototype, Element.prototype, Text.prototype]) {
    const target = proto as unknown as Record<string, unknown>
    target.getClientRects ??= emptyRects
    target.getBoundingClientRect ??= emptyRect
  }
  document.elementFromPoint ??= () => null
}

// Radix positions tooltips with ResizeObserver, which jsdom lacks. Nothing resizes here.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
