import { Image } from '@tiptap/extension-image'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { type Editor, Extension } from '@tiptap/react'
import { t } from '@/lib/i18n'
import { getMediaUrl, isMediaName, storeImage } from '@/lib/media'
import { toast } from '@/lib/toast'
import { pickFiles } from './pick-files'

/**
 * Images in the editor. The document (and `getHTML()`) keeps `<img src="name.png">`, the
 * stored name; only what is drawn on screen uses the image's blob URL.
 */
export const StoredImage = Image.extend({
  // Only stored images: an <img> pasted from a web page (a link, or a data: URL) is left
  // out rather than kept as an image that would be dropped on save.
  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (element) =>
          isMediaName(element.getAttribute('src') ?? '') ? null : false,
      },
    ]
  },
  addNodeView() {
    return ({ node }) => {
      const img = document.createElement('img')
      img.alt = (node.attrs.alt as string | null) ?? ''
      img.draggable = true
      img.dataset.mediaLoading = ''
      const name = node.attrs.src as string
      void getMediaUrl(name).then((url) => {
        delete img.dataset.mediaLoading
        if (url) img.src = url
        else img.alt = `[${t('ไม่พบรูปภาพ', 'Image not found')} ${name}]`
      })
      return { dom: img }
    }
  },
}).configure({ inline: true, allowBase64: false })

/** The image files in a paste or drop, if any. */
export function imageFiles(data: DataTransfer | null): File[] {
  return [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'))
}

/**
 * Stores the files and inserts them at `position` (or the cursor). Files that are not
 * supported or are too large are skipped with a message.
 */
export async function insertImages(
  editor: Editor,
  files: readonly File[],
  position?: number,
): Promise<void> {
  const names: string[] = []
  for (const file of files) {
    try {
      names.push(await storeImage(file))
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t('ใส่รูปภาพไม่สำเร็จ', 'Could not insert image'),
      )
    }
  }
  if (names.length === 0 || editor.isDestroyed) return
  const content = names.map((name) => ({ type: 'image', attrs: { src: name } }))
  const chain = editor.chain().focus()
  if (position === undefined) chain.insertContent(content)
  else chain.insertContentAt(position, content)
  chain.run()
}

/** Opens the file picker and inserts the chosen images at the cursor. */
export function pickImages(editor: Editor): void {
  // `image/*` opens the photo gallery on phones; iOS then hands over HEIC photos as JPEG.
  pickFiles('image/*', true, (files) => void insertImages(editor, files))
}

/** Pasting or dropping image files stores them and inserts them where they land. */
export const ImagePasteDrop = Extension.create({
  name: 'imagePasteDrop',
  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin({
        key: new PluginKey('imagePasteDrop'),
        props: {
          handlePaste: (_view, event) => {
            const files = imageFiles(event.clipboardData)
            if (files.length === 0) return false
            event.preventDefault()
            void insertImages(editor, files)
            return true
          },
          handleDrop: (view, event, _slice, moved) => {
            if (moved) return false // an image dragged within the field: let it move
            const files = imageFiles(event.dataTransfer)
            if (files.length === 0) return false
            event.preventDefault()
            const position = view.posAtCoords({ left: event.clientX, top: event.clientY })
            void insertImages(editor, files, position?.pos)
            return true
          },
        },
      }),
    ]
  },
})
