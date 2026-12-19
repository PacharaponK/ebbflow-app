const PICKER_ATTRIBUTE = 'data-file-picker'

/**
 * Opens the system file picker and passes the chosen files to `onPick`. The input stays in
 * the page until a choice is made: phone browsers (iOS Safari, Chrome on Android) can lose
 * the choice made through an input that is not in the document, and then nothing happens.
 */
export function pickFiles(
  accept: string,
  multiple: boolean,
  onPick: (files: File[]) => void,
): void {
  // A picker closed without the `cancel` event (older browsers) is cleared here.
  for (const old of document.querySelectorAll(`input[${PICKER_ATTRIBUTE}]`)) old.remove()

  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = multiple
  input.setAttribute(PICKER_ATTRIBUTE, '')
  input.tabIndex = -1
  input.setAttribute('aria-hidden', 'true')
  // Out of sight but not display:none, which some phone browsers refuse to open.
  input.style.cssText =
    'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none'
  input.addEventListener(
    'change',
    () => {
      const files = [...(input.files ?? [])]
      input.remove()
      if (files.length > 0) onPick(files)
    },
    { once: true },
  )
  input.addEventListener('cancel', () => input.remove(), { once: true })
  document.body.append(input)
  input.click()
}
