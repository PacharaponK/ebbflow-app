import { Blob as NodeBlob } from 'node:buffer'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { RichContent } from '@/components/RichContent'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { ReviewPage } from '@/features/review/ReviewPage'
import { isBlankHtml, previewText } from '@/lib/html'
import {
  getMediaUrl,
  isSoundName,
  mediaNamesIn,
  renderSoundButtons,
  soundNamesIn,
  stopSounds,
} from '@/lib/media'

/** Records what it was asked to play; `end()` finishes the current file. */
class FakeAudio {
  static played: string[] = []
  static current: FakeAudio | null = null
  src = ''
  private onEnded: (() => void) | null = null
  constructor() {
    FakeAudio.current = this
  }
  addEventListener(type: string, listener: () => void) {
    if (type === 'ended') this.onEnded = listener
  }
  removeAttribute() {
    this.src = ''
  }
  pause() {}
  play() {
    FakeAudio.played.push(this.src)
    return Promise.resolve()
  }
  static end() {
    FakeAudio.current?.onEnded?.()
  }
}

async function storeSound(name: string) {
  const blob = new NodeBlob([name], { type: 'audio/mpeg' }) as unknown as Blob
  await db.media.put({ id: name, name, blob, mime: 'audio/mpeg' })
  return (await getMediaUrl(name))!
}

beforeAll(() => {
  vi.stubGlobal('Audio', FakeAudio)
})
afterAll(() => {
  vi.unstubAllGlobals()
})
beforeEach(async () => {
  stopSounds()
  FakeAudio.played = []
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('sound references', () => {
  it('accepts plain stored sound names only', () => {
    expect(isSoundName('3f2a9c.mp3')).toBe(true)
    expect(isSoundName('hello world.OGG')).toBe(true)
    expect(isSoundName('../a.mp3')).toBe(false)
    expect(isSoundName('https://x.test/a.mp3')).toBe(false)
    expect(isSoundName('a.mp3"><img src=x>')).toBe(false)
    expect(isSoundName('a.png')).toBe(false)
  })

  it('finds the sounds a field plays and turns them into play buttons', () => {
    const html = '<p>dog [sound:a.mp3] [sound:../b.mp3][sound:a.mp3][sound:c.ogg]</p>'
    expect(soundNamesIn(html)).toEqual(['a.mp3', 'c.ogg'])
    expect(mediaNamesIn(`<img src="x.png">${html}`)).toEqual(['x.png', 'a.mp3', 'c.ogg'])

    const rendered = renderSoundButtons(html, new Map([['c.ogg', null]]))
    const template = document.createElement('template')
    template.innerHTML = rendered
    const buttons = [...template.content.querySelectorAll('button')]
    expect(buttons.map((button) => button.dataset.sound ?? null)).toEqual([
      'a.mp3',
      'a.mp3',
      null,
    ])
    expect(buttons[2]!.disabled).toBe(true)
    // A name that is not a stored sound stays as text, never markup.
    expect(template.content.textContent).toContain('[sound:../b.mp3]')
  })

  it('counts a sound as content and names it in previews', () => {
    expect(isBlankHtml('[sound:a.mp3]')).toBe(false)
    expect(previewText('<p>dog [sound:a.mp3]</p>')).toBe('dog (เสียง)')
    expect(previewText('[sound:a.mp3]<img src="a.png">')).toBe('(รูปภาพ) (เสียง)')
  })
})

describe('playing sounds', () => {
  it('plays a sound from its button, and shows when the file is missing', async () => {
    const user = userEvent.setup()
    const url = await storeSound('a.mp3')
    render(<RichContent html="<p>dog [sound:a.mp3] [sound:gone.mp3]</p>" />)

    await user.click(await screen.findByRole('button', { name: 'เล่นเสียง' }))
    await waitFor(() => expect(FakeAudio.played).toEqual([url]))
    expect(await screen.findByRole('button', { name: 'ไม่พบไฟล์เสียง' })).toBeDisabled()
  })

  it('respects the child deck autoplay option while still accepting R', async () => {
    const user = userEvent.setup()
    const sound = await storeSound('silent.mp3')
    const parent = await createDeck({ name: 'Parent' })
    const child = await createDeck({ name: 'Parent::Listening' })
    const config = await db.deckConfigs.get(child.configId)
    await db.deckConfigs.put({ ...config!, id: 'muted', autoplayAudio: false })
    await db.decks.update(child.id, { configId: 'muted' })
    await createNote({
      deckId: child.id,
      type: 'basic',
      front: '[sound:silent.mp3]',
      back: 'test',
    })
    render(
      <MemoryRouter initialEntries={[`/app/decks/${parent.id}/review`]}>
        <Routes>
          <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
        </Routes>
      </MemoryRouter>,
    )
    await screen.findByRole('button', { name: 'เล่นเสียง' })
    expect(FakeAudio.played).toEqual([])
    await user.keyboard('r')
    await waitFor(() => expect(FakeAudio.played).toEqual([sound]))
  })
  it('plays each side’s sounds by itself during review, and again with R', async () => {
    const user = userEvent.setup()
    const question = await storeSound('q.mp3')
    const answer1 = await storeSound('a1.mp3')
    const answer2 = await storeSound('a2.mp3')
    const deck = await createDeck({ name: 'Sounds' })
    await createNote({
      deckId: deck.id,
      type: 'basic',
      front: '<p>dog [sound:q.mp3]</p>',
      back: '<p>หมา [sound:a1.mp3][sound:a2.mp3]</p>',
    })
    render(
      <MemoryRouter initialEntries={[`/app/decks/${deck.id}/review`]}>
        <Routes>
          <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => expect(FakeAudio.played).toEqual([question]))
    await user.click(screen.getByRole('button', { name: /แสดงคำตอบ/ }))
    await waitFor(() => expect(FakeAudio.played).toEqual([question, answer1]))
    FakeAudio.end()
    await waitFor(() => expect(FakeAudio.played).toEqual([question, answer1, answer2]))
    expect(screen.getByText(/R เล่นเสียงอีกครั้ง/)).toBeInTheDocument()

    FakeAudio.played = []
    await user.keyboard('r')
    await waitFor(() => expect(FakeAudio.played).toEqual([question]))
    FakeAudio.end()
    await waitFor(() => expect(FakeAudio.played).toEqual([question, answer1]))
  })
})
