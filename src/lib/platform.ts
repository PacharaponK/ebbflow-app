/** Returns true when running on an Apple desktop/mobile platform. */
export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const target = navigator.platform || navigator.userAgent
  return /Mac|iPhone|iPad|iPod/i.test(target)
}

/** Platform-appropriate modifier key symbol/label for keyboard shortcut hints. */
export function modKeyLabel(): string {
  return isMacPlatform() ? '⌘' : 'Ctrl'
}
