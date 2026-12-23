import type { Lang } from './i18n'

/** Optional spoken callouts via Web Speech API — off by default. */

export type VoiceCue =
  | 'call'
  | 'pass_call'
  | 'grab'
  | 'pass_grab'
  | 'play'
  | 'pass'
  | 'bomb'
  | 'rocket'
  | 'double'
  | 'pass_double'
  | 'win_landlord'
  | 'win_farmer'

const ZH: Record<VoiceCue, string> = {
  call: '叫地主',
  pass_call: '不叫',
  grab: '抢地主',
  pass_grab: '不抢',
  play: '出牌',
  pass: '不出',
  bomb: '炸弹',
  rocket: '火箭',
  double: '加倍',
  pass_double: '不加倍',
  win_landlord: '地主胜',
  win_farmer: '农民胜',
}

const EN: Record<VoiceCue, string> = {
  call: 'Call landlord',
  pass_call: 'Pass bid',
  grab: 'Grab',
  pass_grab: 'Pass grab',
  play: 'Play',
  pass: 'Pass',
  bomb: 'Bomb',
  rocket: 'Rocket',
  double: 'Double',
  pass_double: 'No double',
  win_landlord: 'Landlord wins',
  win_farmer: 'Farmers win',
}

/** Quiet bomb/rocket so they punch without drowning the table. */
const VOLUME: Partial<Record<VoiceCue, number>> = {
  bomb: 0.42,
  rocket: 0.48,
  play: 0.55,
  pass: 0.55,
}

export function speakCue(cue: VoiceCue, lang: Lang, enabled: boolean) {
  if (!enabled) return
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  const text = lang === 'zh' ? ZH[cue] : EN[cue]
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang === 'zh' ? 'zh-CN' : 'en-US'
  u.rate = cue === 'bomb' || cue === 'rocket' ? 0.95 : 1.05
  u.volume = VOLUME[cue] ?? 0.85
  window.speechSynthesis.speak(u)
}
