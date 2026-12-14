import type { UserEvent } from '@testing-library/user-event'

/**
 * Replaces the content of a TipTap editor. jsdom has no layout, so typing key by key into
 * ProseMirror can drop characters; pasting goes through one reliable transaction.
 */
export async function fillRichText(user: UserEvent, editor: HTMLElement, text: string) {
  await user.click(editor)
  await user.keyboard('{Control>}a{/Control}')
  await user.paste(text)
}
