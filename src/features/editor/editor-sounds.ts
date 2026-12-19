import { Node, type Editor } from '@tiptap/react'
import { t } from '@/lib/i18n'
import { isSoundName, playSounds, SOUND_REF, storeSound } from '@/lib/media'
import { toast } from '@/lib/toast'
import { pickFiles } from './pick-files'

// Parse references in text nodes only, leaving attributes and stored Anki HTML intact.
export function soundMarkup(value: string) {
  if (!value.includes('[sound:')) return value
  const template = document.createElement('template')
  template.innerHTML = value
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  for (const text of nodes) {
    let at = 0
    for (const match of text.data.matchAll(SOUND_REF)) {
      if (!isSoundName(match[1]!)) continue
      const span = document.createElement('span')
      span.dataset.editorSound = ''
      span.textContent = match[0]
      text.before(text.data.slice(at, match.index), span)
      at = match.index + match[0].length
    }
    if (at) text.deleteData(0, at)
  }
  return template.innerHTML
}

export const StoredSound = Node.create({
  name: 'sound',
  inline: true,
  group: 'inline',
  atom: true,
  addAttributes: () => ({ name: { default: '' } }),
  parseHTML: () => [
    {
      tag: 'span[data-editor-sound]',
      getAttrs: (el) => {
        const name = el.textContent.slice(7, -1)
        return isSoundName(name) ? { name } : false
      },
    },
  ],
  renderHTML: ({ node }) => [
    'span',
    { 'data-editor-sound': '' },
    '[sound:' + node.attrs.name + ']',
  ],
  addNodeView:
    () =>
    ({ node }) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'rounded-full bg-secondary px-2 text-sm'
      button.textContent = `▶ ${t('เล่นเสียง', 'Play audio')}`
      button.addEventListener('click', () => playSounds([node.attrs.name]))
      return { dom: button }
    },
})

/** Sound types for the picker: extensions too, for phone files that report no type. */
const SOUND_ACCEPT = 'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.webm'

export function pickSound(editor: Editor) {
  pickFiles(SOUND_ACCEPT, false, async ([file]) => {
    if (!file) return
    try {
      const name = await storeSound(file)
      if (!editor.isDestroyed)
        editor.chain().focus().insertContent({ type: 'sound', attrs: { name } }).run()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t('เพิ่มเสียงไม่สำเร็จ', 'Could not add audio'),
      )
    }
  })
}
