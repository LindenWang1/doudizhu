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
  /** One tap lifts the whole answer to the play on the table. */
  smartPick: boolean
  highContrast: boolean
  reducedMotion: boolean
  takeBacks: boolean
  /** Pass by itself when nothing in your hand can beat the table. */
  autoPass: boolean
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
    smartPick: true,
    highContrast: false,
    reducedMotion: false,
    takeBacks: true,
    autoPass: false,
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

const CHOICES: Partial<Record<keyof Settings, readonly unknown[]>> = {
  lang: ['en', 'zh'],
  difficulty: ['easy', 'normal', 'hard'],
  sortMode: ['rank', 'suit'],
  cloth: ['indigo', 'tea', 'madder'],
  pace: ['slow', 'normal', 'fast'],
}

const areNames = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every((name) => typeof name === 'string')

function isUsable(key: keyof Settings, value: unknown): boolean {
  if (key === 'names') return areNames(value)
  return CHOICES[key]?.includes(value) ?? typeof value === 'boolean'
}

/** Fills in anything missing or damaged with the usual setting. */
export function readSettings(saved: Partial<Settings>, lang?: Lang): Settings {
  const usual = defaultSettings(lang)
  const usable = Object.entries(saved).filter(([key, value]) => key in usual && isUsable(key as keyof Settings, value))
  return { ...usual, ...Object.fromEntries(usable) }
}

/** A link can choose the language, so a Chinese page can open the game in Chinese. */
function langInAddress(): Partial<Settings> {
  const lang = new URLSearchParams(location.search).get('lang')
  return lang === 'en' || lang === 'zh' ? { lang } : {}
}

export function loadSettings(): Settings {
  const saved = readSaved<Partial<Settings>>(SETTINGS_KEY) ?? fromOldSettings(readSaved<OldSettings>(OLD_SETTINGS_KEY) ?? {})
  return readSettings({ ...saved, ...langInAddress() })
}

export const saveSettings = (settings: Settings) => save(SETTINGS_KEY, settings)
