/** Small sounds made with Web Audio, so there are no files to load. */

let ctx: AudioContext | null = null

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C()
  }
  return ctx
}

function beep(freq: number, dur: number, type: OscillatorType, gain = 0.04) {
  const c = ac()
  if (!c) return
  void c.resume()
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.value = gain
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur)
  o.connect(g)
  g.connect(c.destination)
  o.start()
  o.stop(c.currentTime + dur)
}

export type Cue = 'deal' | 'play' | 'pass' | 'bomb' | 'win' | 'lose'

interface Note {
  at: number
  frequency: number
  length: number
  shape: OscillatorType
  volume: number
}

const note = (at: number, frequency: number, length: number, shape: OscillatorType = 'sine', volume = 0.04): Note => ({
  at,
  frequency,
  length,
  shape,
  volume,
})

/** Winning notes borrow the five-tone scale of folk tunes. */
const CUES: Record<Cue, Note[]> = {
  deal: [0, 60, 120, 180].map((at) => note(at, 300, 0.04, 'triangle', 0.02)),
  play: [note(0, 340, 0.08)],
  pass: [note(0, 220, 0.06, 'sine', 0.025)],
  bomb: [note(0, 90, 0.35, 'square', 0.05), note(60, 60, 0.4, 'sawtooth', 0.04)],
  win: [523, 587, 659, 784, 1047].map((frequency, index) => note(index * 95, frequency, 0.2)),
  lose: [440, 392, 330].map((frequency, index) => note(index * 130, frequency, 0.22)),
}

export function playCue(cue: Cue) {
  for (const { at, frequency, length, shape, volume } of CUES[cue]) {
    setTimeout(() => beep(frequency, length, shape, volume), at)
  }
}
