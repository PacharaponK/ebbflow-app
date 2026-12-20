import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Opens a dropdown (src/components/ui/select.tsx) and picks the option with this name. */
export async function chooseOption(
  user: UserEvent,
  trigger: HTMLElement,
  option: string | RegExp,
) {
  await user.click(trigger)
  await user.click(await screen.findByRole('option', { name: option }))
}
