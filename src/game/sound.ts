/** Small sounds made with Web Audio, so there are no files to load. */

export type Cue = 'deal' | 'play' | 'pass' | 'bomb' | 'rocket' | 'win' | 'lose'

/** A pitched sound that slides from one frequency to another as it fades. */
interface Tone {
  kind: 'tone'
  at: number
  from: number
  to: number
  length: number
  shape: OscillatorType
  volume: number
}

/** A burst of filtered noise: paper, wood or thunder, depending on its pitch and length. */
interface Noise {
  kind: 'noise'
  at: number
  pitch: number
  /** How narrow the band around the pitch is. */
  focus: number
  length: number
  volume: number
}

type Sound = Tone | Noise

const tone = (at: number, from: number, to: number, length: number, volume: number, shape: OscillatorType = 'sine'): Tone => ({
  kind: 'tone',
  at,
  from,
  to,
  length,
  shape,
  volume,
})

const noise = (at: number, pitch: number, length: number, volume: number, focus = 0.8): Noise => ({
  kind: 'noise',
  at,
  pitch,
  focus,
  length,
  volume,
})

/** A card slapped on cloth: a papery click with a soft thud under it. */
const slap = (at: number, volume: number): Sound[] => [
  noise(at, 3200, 0.045, 0.5 * volume),
  noise(at + 0.004, 900, 0.07, 0.35 * volume),
  tone(at, 170, 80, 0.09, 0.4 * volume),
]

const knock = (at: number): Sound[] => [tone(at, 230, 150, 0.07, 0.16), noise(at, 600, 0.03, 0.12, 1.5)]

/** A plucked string: a bright note with its octave dying away faster. */
const pluck = (at: number, pitch: number): Sound[] => [
  tone(at, pitch, pitch, 0.7, 0.13, 'triangle'),
  tone(at, pitch * 2, pitch * 2, 0.3, 0.05, 'triangle'),
  noise(at, pitch * 4, 0.02, 0.06, 2),
]

const boom = (at: number): Sound[] => [
  ...slap(at, 0.6),
  tone(at, 130, 36, 0.7, 0.42),
  noise(at, 220, 0.6, 0.45, 0.5),
  noise(at, 1400, 0.18, 0.18, 0.5),
]

const FLICKS = Array.from({ length: 9 }, (_, index) => index * 0.06)

/** Winning and losing borrow the five-tone scale of folk tunes. */
const CUES: Record<Cue, Sound[]> = {
  deal: FLICKS.map((at, index) => noise(at, 2600 + (index % 3) * 350, 0.035, 0.14)),
  play: slap(0, 0.7),
  pass: [...knock(0), ...knock(0.11)],
  bomb: boom(0),
  rocket: [tone(0, 280, 1500, 0.38, 0.1, 'triangle'), noise(0, 2400, 0.38, 0.12, 0.6), ...boom(0.36)],
  win: [523, 587, 659, 784, 1047].flatMap((pitch, index) => pluck(index * 0.1, pitch)),
  lose: [440, 392, 330].flatMap((pitch, index) => pluck(index * 0.16, pitch)),
}

const SILENT = 0.0001

function fade(context: BaseAudioContext, { at, length, volume }: Sound, start: number): GainNode {
  const gain = context.createGain()
  gain.gain.setValueAtTime(SILENT, start + at)
  gain.gain.exponentialRampToValueAtTime(volume, start + at + 0.004)
  gain.gain.exponentialRampToValueAtTime(SILENT, start + at + length)
  return gain
}

function toneSource(context: BaseAudioContext, { at, from, to, length, shape }: Tone, start: number) {
  const source = context.createOscillator()
  source.type = shape
  source.frequency.setValueAtTime(from, start + at)
  source.frequency.exponentialRampToValueAtTime(to, start + at + length)
  return { source, end: source }
}

function noiseSource(context: BaseAudioContext, { pitch, focus, length }: Noise) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = buffer
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = pitch
  filter.Q.value = focus
  source.connect(filter)
  return { source, end: filter }
}

/** Lines up every part of a sound on the audio clock, so the parts stay in time on a busy page. */
export function scheduleCue(context: BaseAudioContext, cue: Cue, start: number) {
  for (const sound of CUES[cue]) {
    const { source, end } = sound.kind === 'tone' ? toneSource(context, sound, start) : noiseSource(context, sound)
    end.connect(fade(context, sound, start)).connect(context.destination)
    source.start(start + sound.at)
    source.stop(start + sound.at + sound.length)
  }
}

let context: AudioContext | null = null

export function playCue(cue: Cue) {
  if (typeof AudioContext === 'undefined') return
  context ??= new AudioContext()
  void context.resume()
  scheduleCue(context, cue, context.currentTime + 0.01)
}
