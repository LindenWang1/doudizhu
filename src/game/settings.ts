import type { Difficulty, SortMode } from '../engine'
import type { Lang } from '../i18n'
import { readSaved, save } from './storage'

const SETTINGS_KEY = 'ddz-settings-v2'
const OLD_SETTINGS_KEY = 'ddz-settings-v1'

export type ClothColor = 'indigo' | 'tea' | 'madder'
export type Pace = 'slow' | 'normal' | 'fast'

export interface Settings {
  lang: Lang
  difficulty: Difficulty
  sortMode: SortMode
  cloth: ClothColor
  pace: Pace
  /** Names the player typed, by seat. Empty means the usual name in the current language. */
  names: [string, string, string]
  showCounter: boolean
  sound: boolean
  voice: boolean
  tips: boolean
  shortcuts: boolean
  dragSelect: boolean
  highContrast: boolean
  reducedMotion: boolean
  takeBacks: boolean
  allowDouble: boolean
  openHand: boolean
}

function browserLang(): Lang {
  return typeof navigator !== 'undefined' && navigator.language.startsWith('zh') ? 'zh' : 'en'
}

export function defaultSettings(lang: Lang = browserLang()): Settings {
  return {
    lang,
    difficulty: 'normal',
    sortMode: 'rank',
    cloth: 'indigo',
    pace: 'normal',
    names: ['', '', ''],
    showCounter: true,
    sound: true,
    voice: false,
    tips: true,
    shortcuts: true,
    dragSelect: true,
    highContrast: false,
    reducedMotion: false,
    takeBacks: true,
    allowDouble: false,
    openHand: false,
  }
}

type OldSettings = Partial<Settings> & { mingPai?: boolean; voiceCallouts?: boolean; keyboardShortcuts?: boolean }

/** Bring over what someone chose in the first version of the game. */
export function fromOldSettings(old: OldSettings): Partial<Settings> {
  const { lang, difficulty, sortMode, showCounter, sound, dragSelect, highContrast, reducedMotion, allowDouble } = old
  const carried: Partial<Settings> = {
    lang,
    difficulty,
    sortMode,
    showCounter,
    sound,
    dragSelect,
    highContrast,
    reducedMotion,
    allowDouble,
    openHand: old.mingPai,
    voice: old.voiceCallouts,
    shortcuts: old.keyboardShortcuts,
  }
  return Object.fromEntries(Object.entries(carried).filter(([, value]) => value !== undefined))
}

export function loadSettings(): Settings {
  const saved = readSaved<Partial<Settings>>(SETTINGS_KEY)
  if (saved) return { ...defaultSettings(), ...saved }
  return { ...defaultSettings(), ...fromOldSettings(readSaved<OldSettings>(OLD_SETTINGS_KEY) ?? {}) }
}

export const saveSettings = (settings: Settings) => save(SETTINGS_KEY, settings)
