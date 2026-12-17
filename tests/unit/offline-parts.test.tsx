import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from '@/components/Toaster'
import { InstallAppButton, OfflineNotice } from '@/features/app-shell/OfflineParts'
import { clearToasts } from '@/lib/toast'

function offerInstall(outcome: 'accepted' | 'dismissed') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn<() => Promise<void>>(async () => {}),
    userChoice: Promise.resolve({ outcome }),
  })
  act(() => {
    window.dispatchEvent(event)
  })
  return event
}

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'))
  })
}

beforeEach(() => clearToasts())
afterEach(() => vi.restoreAllMocks())

describe('InstallAppButton', () => {
  it('appears only when the browser offers to install, and installs on click', async () => {
    const user = userEvent.setup()
    render(
      <>
        <InstallAppButton />
        <Toaster />
      </>,
    )
    expect(screen.queryByRole('button', { name: 'ติดตั้งแอปบนเครื่องนี้' })).toBeNull()

    const offer = offerInstall('accepted')
    expect(offer.defaultPrevented).toBe(true)
    await user.click(screen.getByRole('button', { name: 'ติดตั้งแอปบนเครื่องนี้' }))
    expect(offer.prompt).toHaveBeenCalledOnce()
    expect(await screen.findByText('ติดตั้งแอปแล้ว')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'ติดตั้งแอปบนเครื่องนี้' })).toBeNull()
  })

  it('hides after the offer is turned down, and shows an icon on phones', async () => {
    const user = userEvent.setup()
    render(<InstallAppButton compact />)
    offerInstall('dismissed')
    await user.click(screen.getByRole('button', { name: 'ติดตั้งแอป' }))
    expect(screen.queryByRole('button', { name: 'ติดตั้งแอป' })).toBeNull()
    expect(screen.queryByText('ติดตั้งแอปแล้ว')).toBeNull()
  })
})

describe('OfflineNotice', () => {
  it('says the app keeps working while the connection is gone', () => {
    render(<OfflineNotice />)
    expect(screen.queryByText(/ไม่ได้เชื่อมต่ออินเทอร์เน็ต/)).toBeNull()
    setOnline(false)
    expect(screen.getByText(/ไม่ได้เชื่อมต่ออินเทอร์เน็ต/)).toBeInTheDocument()
    setOnline(true)
    expect(screen.queryByText(/ไม่ได้เชื่อมต่ออินเทอร์เน็ต/)).toBeNull()
  })
})
