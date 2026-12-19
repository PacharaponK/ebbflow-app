import { render } from '@testing-library/react'
import { Seo } from '@/components/Seo'

const head = () => document.head

describe('<Seo>', () => {
  it('writes title, description, canonical and social tags with absolute URLs', () => {
    render(<Seo title="How FSRS works" description="A guide." path="/how-fsrs-works" />)

    expect(document.title).toBe('How FSRS works · Ebbflow')
    expect(head().querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      'A guide.',
    )
    expect(head().querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://ebbflow.test/how-fsrs-works',
    )
    expect(head().querySelector('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://ebbflow.test/how-fsrs-works',
    )
    expect(head().querySelector('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://ebbflow.test/og/default.png',
    )
    expect(head().querySelector('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    )
    expect(head().querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(
      /^index/,
    )
  })

  it('marks noindex pages and gives them no canonical', () => {
    render(<Seo title="Decks" description="App." path="/app" noindex />)
    expect(head().querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    )
    expect(head().querySelector('link[rel="canonical"]')).toBeNull()
  })

  it('keeps the full title when asked', () => {
    render(<Seo title="Ebbflow: flashcards" fullTitle description="x" path="/" />)
    expect(document.title).toBe('Ebbflow: flashcards')
  })

  it('emits hreflang alternates and localized og:locale when provided', () => {
    render(
      <Seo
        title="How FSRS works"
        description="English guide."
        path="/en/how-fsrs-works"
        locale="en"
        alternates={{ th: '/how-fsrs-works', en: '/en/how-fsrs-works' }}
      />,
    )

    expect(head().querySelector('meta[property="og:locale"]')).toHaveAttribute(
      'content',
      'en_US',
    )
    expect(head().querySelector('meta[property="og:locale:alternate"]')).toHaveAttribute(
      'content',
      'th_TH',
    )
    expect(head().querySelector('link[rel="alternate"][hreflang="th"]')).toHaveAttribute(
      'href',
      'https://ebbflow.test/how-fsrs-works',
    )
    expect(head().querySelector('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://ebbflow.test/en/how-fsrs-works',
    )
    expect(
      head().querySelector('link[rel="alternate"][hreflang="x-default"]'),
    ).toHaveAttribute('href', 'https://ebbflow.test/how-fsrs-works')
  })

  it('serialises JSON-LD safely', () => {
    const { container } = render(
      <Seo
        title="x"
        description="x"
        path="/"
        jsonLd={{ '@type': 'Thing', name: '</script><script>alert(1)</script>' }}
      />,
    )
    const script = container.querySelector('script[type="application/ld+json"]')
    expect(script?.innerHTML).not.toContain('</script>')
    expect(JSON.parse(script?.textContent ?? '{}').name).toBe(
      '</script><script>alert(1)</script>',
    )
  })
})
