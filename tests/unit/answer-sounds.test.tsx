import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { db } from '@/db/db'
import { createDeck, createNote } from '@/db/repositories'
import { Rating } from '@/db/types'
import { ReviewPage } from '@/features/review/ReviewPage'
import {
  ANSWER_SOUNDS_KEY,
  ANSWER_TONES,
  answerSoundsEnabled,
  playAnswerSound,
  setAnswerSoundsEnabled,
} from '@/lib/answer-sounds'

/** Frequencies of every note started, in order, across all tones played. */
let played: number[] = []

class FakeParam {
  value = 0
  setValueAtTime() {}
  exponentialRampToValueAtTime() {}
}
class FakeNode {
  connect(next: FakeNode) {
    return next
  }
}
class FakeOscillator extends FakeNode {
  type = 'sine'
  frequency = new FakeParam()
  start() {
    played.push(this.frequency.value)
  }
  stop() {}
}
class FakeGain extends FakeNode {
  gain = new FakeParam()
}
class FakeAudioContext {
  state = 'running'
  currentTime = 0
  destination = new FakeNode()
  createOscillator() {
    return new FakeOscillator()
  }
  createGain() {
    return new FakeGain()
  }
  resume() {
    return Promise.resolve()
  }
}

const freqs = (rating: Rating) => ANSWER_TONES[rating].notes.map((note) => note.freq)

function renderReview(deckId: string) {
  return render(
    <MemoryRouter initialEntries={[`/app/decks/${deckId}/review`]}>
      <Routes>
        <Route path="/app/decks/:deckId/review" element={<ReviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('answer sounds', () => {
  it('does nothing when the browser has no Web Audio', () => {
    expect(() => playAnswerSound(Rating.Good)).not.toThrow()
  })

  describe('with Web Audio', () => {
    beforeAll(() => vi.stubGlobal('AudioContext', FakeAudioContext))
    afterAll(() => vi.unstubAllGlobals())
    beforeEach(async () => {
      played = []
      localStorage.removeItem(ANSWER_SOUNDS_KEY)
      await Promise.all(db.tables.map((table) => table.clear()))
    })

    it('plays a different tone for each answer', () => {
      const tones = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].map(
        (rating) => {
          played = []
          playAnswerSound(rating)
          return played.join(',')
        },
      )
      expect(tones[2]).toBe(freqs(Rating.Good).join(','))
      expect(new Set(tones).size).toBe(4)
    })

    it('stays quiet when turned off, and remembers the choice', () => {
      setAnswerSoundsEnabled(false)
      expect(localStorage.getItem(ANSWER_SOUNDS_KEY)).toBe('off')
      expect(answerSoundsEnabled()).toBe(false)
      playAnswerSound(Rating.Easy)
      expect(played).toEqual([])

      setAnswerSoundsEnabled(true)
      expect(localStorage.getItem(ANSWER_SOUNDS_KEY)).toBeNull()
      playAnswerSound(Rating.Easy)
      expect(played).toEqual(freqs(Rating.Easy))
    })

    it('plays on answer button clicks and keys, and the header button mutes it', async () => {
      const user = userEvent.setup()
      const deck = await createDeck({ name: 'Vocab' })
      for (let i = 1; i <= 3; i++) {
        await createNote(
          { deckId: deck.id, type: 'basic', front: `Word ${i}`, back: `Meaning ${i}` },
          1000 + i * 100,
        )
      }
      renderReview(deck.id)
      expect(await screen.findByText('Word 1')).toBeInTheDocument()

      // Revealing the answer is silent; answering plays that answer's tone.
      await user.click(screen.getByRole('button', { name: /แสดงคำตอบ/ }))
      expect(played).toEqual([])
      await user.click(screen.getByRole('button', { name: /^ดี/ }))
      expect(played).toEqual(freqs(Rating.Good))
      await waitFor(() => expect(screen.queryByText('Meaning 1')).not.toBeInTheDocument())

      // Keyboard answers play the same tones.
      played = []
      await user.keyboard(' ')
      await screen.findByText(/^Meaning/)
      await user.keyboard('1')
      expect(played).toEqual(freqs(Rating.Again))

      // Muting from the review header silences the next answer.
      const toggle = screen.getByRole('button', { name: 'เสียงตอบ' })
      expect(toggle).toHaveAttribute('aria-pressed', 'true')
      await user.click(toggle)
      expect(toggle).toHaveAttribute('aria-pressed', 'false')
      expect(localStorage.getItem(ANSWER_SOUNDS_KEY)).toBe('off')

      played = []
      await user.click(await screen.findByRole('button', { name: /แสดงคำตอบ/ }))
      await user.click(screen.getByRole('button', { name: /^ง่าย/ }))
      expect(played).toEqual([])
    })
  })
})
