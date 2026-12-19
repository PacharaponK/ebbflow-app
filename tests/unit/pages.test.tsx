import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { HowFsrsWorksPage } from '@/features/marketing/HowFsrsWorksPage'
import { FAQ } from '@/features/marketing/faq'
import { LandingPage } from '@/features/marketing/LandingPage'
import { NotFoundPage } from '@/features/marketing/NotFoundPage'

const wrap = (ui: ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('marketing pages', () => {
  it('landing page has one h1, the FAQ and structured data', () => {
    const { container } = wrap(<LandingPage />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    for (const item of FAQ) expect(screen.getByText(item.question)).toBeInTheDocument()

    const types = [
      ...container.querySelectorAll('script[type="application/ld+json"]'),
    ].map((s) => JSON.parse(s.textContent ?? '{}')['@type'])
    expect(types).toEqual(['Organization', 'WebSite', 'WebApplication', 'FAQPage'])
  })

  it('aligns demo import links, optimiser copy, and local-only vs sync-enabled build notes', () => {
    const local = wrap(<LandingPage syncEnabled={false} />)
    const apkgLink = screen.getByRole('link', { name: 'นำเข้า .apkg' })
    const csvLink = screen.getByRole('link', { name: 'นำเข้า CSV' })
    expect(apkgLink).toHaveAttribute('href', '/app/import')
    expect(csvLink).toHaveAttribute('href', '/app/import')
    expect(screen.queryByText(/เร็ว ๆ นี้/)).not.toBeInTheDocument()
    expect(screen.queryByText(/ยังไม่พร้อมใช้งาน/)).not.toBeInTheDocument()
    expect(screen.getByText(/เวอร์ชันนี้เก็บข้อมูลในเครื่องเท่านั้น/)).toBeInTheDocument()
    local.unmount()

    wrap(<LandingPage syncEnabled={true} />)
    expect(screen.getByText(/โฮสต์นี้เปิดบริการซิงก์แบบไม่บังคับ/)).toBeInTheDocument()
    expect(
      screen.getByText(/วิธีเข้าสู่ระบบที่มีให้เลือกขึ้นอยู่กับการตั้งค่าของโฮสต์นี้/),
    ).toBeInTheDocument()
  })

  it('landing page renders the hero workflow preview and switches steps', async () => {
    const user = userEvent.setup()
    wrap(<LandingPage />)

    expect(screen.getByText(/ตัวอย่างการทำงาน/)).toBeInTheDocument()
    const stepTwo = screen.getByRole('button', { name: '2 เพิ่มการ์ด' })
    await user.click(stepTwo)

    expect(stepTwo).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('เพิ่มแล้ว 2 การ์ด')).toBeInTheDocument()

    const stepFour = screen.getByRole('button', { name: '4 FSRS-7' })
    await user.click(stepFour)
    expect(stepFour).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/S 1\.0d → 6\.2d/)).toBeInTheDocument()
  })

  it('FSRS guide has one h1, linked sections and article metadata', () => {
    wrap(<HowFsrsWorksPage />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const toc = screen.getByRole('navigation', { name: 'ในหน้านี้' })
    for (const link of toc.querySelectorAll('a')) {
      const id = link.getAttribute('href')?.slice(1) ?? ''
      expect(document.getElementById(id)).not.toBeNull()
    }
    expect(document.head.querySelector('meta[property="og:type"]')).toHaveAttribute(
      'content',
      'article',
    )
  })

  it('FSRS guide shows the default 90% retention row equal to stability', () => {
    wrap(<HowFsrsWorksPage />)
    expect(
      screen.getByRole('cell', { name: '90% (ค่าเริ่มต้น)' }).nextElementSibling,
    ).toHaveTextContent('10 วัน')
  })

  it('404 page is noindex', () => {
    wrap(<NotFoundPage />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'ไม่พบหน้านี้' }),
    ).toBeInTheDocument()
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    )
  })
})
