import { useSyncExternalStore } from 'react'
import { Rating } from '@/db/types'

/**
 * Short tones played when a card is answered, one per answer button, so each answer can be
 * told apart by ear. They are generated with the Web Audio API: nothing to download, and they
 * work offline. The on/off choice is saved on this device.
 */

export const ANSWER_SOUNDS_KEY = 'ebbflow.answerSounds'

interface Note {
  /** Frequency in Hz. */
  freq: number
  /** Start, in seconds after the tone begins. */
  at: number
  /** Length in seconds. */
  length: number
}

// Again falls, Hard holds one low note, Good rises, Easy climbs a bright arpeggio.
export const ANSWER_TONES: Record<Rating, { wave: OscillatorType; notes: Note[] }> = {
  [Rating.Again]: {
    wave: 'triangle',
    notes: [
      { freq: 392, at: 0, length: 0.11 },
      { freq: 294, at: 0.09, length: 0.18 },
    ],
  },
  [Rating.Hard]: {
    wave: 'triangle',
    notes: [{ freq: 440, at: 0, length: 0.16 }],
  },
  [Rating.Good]: {
    wave: 'sine',
    notes: [
      { freq: 523.25, at: 0, length: 0.1 },
      { freq: 659.25, at: 0.08, length: 0.16 },
    ],
  },
  [Rating.Easy]: {
    wave: 'sine',
    notes: [
      { freq: 523.25, at: 0, length: 0.09 },
      { freq: 659.25, at: 0.07, length: 0.09 },
      { freq: 783.99, at: 0.14, length: 0.2 },
    ],
  },
}

const VOLUME = 0.12

let context: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (context) return context
  const Ctor =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext)
  if (!Ctor) return null
  try {
    context = new Ctor()
  } catch {
    return null
  }
  return context
}

/** Plays the tone for an answer. Call it from the click or key press, so browsers allow sound. */
export function playAnswerSound(rating: Rating): void {
  if (!answerSoundsEnabled()) return
  const ctx = audioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})

  const tone = ANSWER_TONES[rating]
  const start = ctx.currentTime + 0.005
  for (const note of tone.notes) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = tone.wave
    osc.frequency.value = note.freq
    const t0 = start + note.at
    const t1 = t0 + note.length
    // A quick fade in and out, so the notes don't click.
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(VOLUME, t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t1)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t1 + 0.02)
  }
}

const listeners = new Set<() => void>()
/** Used when storage is unavailable (private mode): the choice lasts until the page closes. */
let unsaved: boolean | null = null

export function answerSoundsEnabled(): boolean {
  if (unsaved !== null) return unsaved
  try {
    return localStorage.getItem(ANSWER_SOUNDS_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setAnswerSoundsEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(ANSWER_SOUNDS_KEY)
    else localStorage.setItem(ANSWER_SOUNDS_KEY, 'off')
    unsaved = null
  } catch {
    unsaved = on
  }
  for (const listener of listeners) listener()
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

/** Whether answer sounds are on (the default), and a way to change it. */
export function useAnswerSounds(): [boolean, (on: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, answerSoundsEnabled, () => true)
  return [enabled, setAnswerSoundsEnabled]
}
