import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import {
  countStarterCards,
  getStarterDeckCatalog,
  getTutorialDeck,
  loadAllStarterDecks,
} from '@/features/decks/starter-decks'
import { StarterDecksPage } from '@/features/decks/StarterDecksPage'
import { HowFsrsWorksPage } from '@/features/marketing/HowFsrsWorksPage'
import { LandingPage } from '@/features/marketing/LandingPage'
import {
  LOCALE_KEY,
  localeFromPath,
  marketingPath,
  RouteLocaleContext,
  swapMarketingPath,
} from '@/lib/i18n'
import { DAY_MS, formatDuration, formatInterval, HOUR_MS, MINUTE_MS } from '@/lib/time'

describe('i18n helpers', () => {
  it('detects and maps marketing paths between Thai and English', () => {
    expect(localeFromPath('/')).toBe('th')
    expect(localeFromPath('/how-fsrs-works')).toBe('th')
    expect(localeFromPath('/en')).toBe('en')
    expect(localeFromPath('/en/how-fsrs-works')).toBe('en')

    expect(marketingPath('/', 'th')).toBe('/')
    expect(marketingPath('/', 'en')).toBe('/en')
    expect(marketingPath('/how-fsrs-works', 'th')).toBe('/how-fsrs-works')
    expect(marketingPath('/how-fsrs-works', 'en')).toBe('/en/how-fsrs-works')

    expect(swapMarketingPath('/', 'en')).toBe('/en')
    expect(swapMarketingPath('/en', 'th')).toBe('/')
    expect(swapMarketingPath('/how-fsrs-works', 'en')).toBe('/en/how-fsrs-works')
    expect(swapMarketingPath('/en/how-fsrs-works/', 'th')).toBe('/how-fsrs-works')
  })

  it('formats intervals and durations in Thai and English', () => {
    expect(formatInterval(30_000, 'en')).toBe('1m')
    expect(formatInterval(10 * MINUTE_MS, 'en')).toBe('10m')
    expect(formatInterval(2 * HOUR_MS, 'en')).toBe('2h')
    expect(formatInterval(1 * DAY_MS, 'en')).toBe('1d')
    expect(formatInterval(5 * DAY_MS, 'en')).toBe('5d')
    expect(formatInterval(60 * DAY_MS, 'en')).toBe('2mo')
    expect(formatInterval(365 * DAY_MS, 'en')).toBe('1y')

    expect(formatDuration(8_000, 'en')).toBe('8s')
    expect(formatDuration(90_000, 'en')).toBe('2m')
    expect(formatDuration(2 * HOUR_MS + 15 * MINUTE_MS, 'en')).toBe('2h 15m')
  })

  it('provides complete English and Thai translations for all starter decks', async () => {
    const thCatalog = getStarterDeckCatalog('th')
    const enCatalog = getStarterDeckCatalog('en')
    expect(enCatalog.length).toBe(thCatalog.length)
    expect(enCatalog.length).toBe(12)

    const [thDecks, enDecks] = await Promise.all([
      loadAllStarterDecks('th'),
      loadAllStarterDecks('en'),
    ])
    expect(enDecks.length).toBe(thDecks.length)
    for (let i = 0; i < thDecks.length; i++) {
      expect(enDecks[i]!.id).toBe(thDecks[i]!.id)
      expect(enDecks[i]!.notes.length).toBe(thDecks[i]!.notes.length)
      expect(thDecks[i]!.notes.length).toBe(thDecks[i]!.noteCount)
      expect(countStarterCards(thDecks[i]!)).toBe(thDecks[i]!.cardCount)
      expect(enDecks[i]!.name).not.toBe(thDecks[i]!.name)
    }
    expect(getTutorialDeck('en').name).toBe('Meet Ebbflow in 5 Cards')
  })
})

describe('English UI rendering & language switcher', () => {
  it('renders LandingPage and HowFsrsWorksPage in English when route locale is en', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/en']}>
        <RouteLocaleContext.Provider value="en">
          <LandingPage />
        </RouteLocaleContext.Provider>
      </MemoryRouter>,
    )
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Flashcards that plan your next review/i,
      }),
    ).toBeInTheDocument()
    unmount()

    render(
      <MemoryRouter initialEntries={['/en/how-fsrs-works']}>
        <RouteLocaleContext.Provider value="en">
          <HowFsrsWorksPage />
        </RouteLocaleContext.Provider>
      </MemoryRouter>,
    )
    expect(
      screen.getByRole('heading', { level: 1, name: /How FSRS works/i }),
    ).toBeInTheDocument()
  })

  it('switches app locale live and persists preference to localStorage', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <LanguageSwitcher mode="app" />
        <StarterDecksPage />
      </MemoryRouter>,
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'สำรับพร้อมใช้งาน' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'EN' }))
    expect(localStorage.getItem(LOCALE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Starter decks' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Meet Ebbflow in 5 Cards')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ไทย' }))
    expect(localStorage.getItem(LOCALE_KEY)).toBe('th')
    expect(document.documentElement.lang).toBe('th')
    expect(
      screen.getByRole('heading', { level: 1, name: 'สำรับพร้อมใช้งาน' }),
    ).toBeInTheDocument()
  })
})
