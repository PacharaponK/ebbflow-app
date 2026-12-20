import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { LOCALE_KEY, resetLocale } from '@/lib/i18n'

afterEach(() => {
  cleanup()
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LOCALE_KEY)
  }
  resetLocale('th')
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

// jsdom has no modal dialogs. Enough of one for the card info dialog: open, close, 'close'.
function showModal(this: HTMLDialogElement) {
  this.open = true
}
function closeDialog(this: HTMLDialogElement) {
  if (!this.open) return
  this.open = false
  this.dispatchEvent(new Event('close'))
}
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = showModal
  HTMLDialogElement.prototype.close = closeDialog
}

// Radix dropdowns capture the pointer and scroll the chosen option into view; jsdom has
// neither. Nothing needs to happen here.
if (typeof Element !== 'undefined') {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => {}
  Element.prototype.releasePointerCapture ??= () => {}
  Element.prototype.scrollIntoView ??= () => {}
}
