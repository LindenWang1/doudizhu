/** Tiny Web Audio cues — no asset files; respects mute. */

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

export function playCue(
  kind: 'play' | 'pass' | 'bomb' | 'win' | 'click' | 'emote',
  enabled: boolean,
) {
  if (!enabled) return
  switch (kind) {
    case 'click':
      beep(520, 0.04, 'triangle', 0.025)
      break
    case 'play':
      beep(340, 0.08, 'sine', 0.045)
      break
    case 'pass':
      beep(220, 0.06, 'sine', 0.03)
      break
    case 'bomb':
      beep(160, 0.12, 'square', 0.05)
      setTimeout(() => beep(240, 0.1, 'square', 0.04), 70)
      break
    case 'win':
      beep(440, 0.1, 'sine', 0.04)
      setTimeout(() => beep(554, 0.12, 'sine', 0.04), 90)
      setTimeout(() => beep(659, 0.16, 'sine', 0.045), 180)
      break
    case 'emote':
      beep(600, 0.05, 'triangle', 0.03)
      break
  }
}
