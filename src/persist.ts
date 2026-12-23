import type { Difficulty, SortMode } from './engine'
import type { Lang } from './i18n'
import type { AiPace } from './match'

const SETTINGS_KEY = 'ddz-settings-v1'
const HISTORY_KEY = 'ddz-history-v1'
const SESSION_KEY = 'ddz-session-v1'

export type TableTheme = 'teal' | 'dusk' | 'crimson'

export interface Settings {
  lang: Lang
  difficulty: Difficulty
  showCounter: boolean
  sortMode: SortMode
  sound: boolean
  tutorialDone: boolean
  theme: TableTheme
  reducedMotion: boolean
  highContrast: boolean
  keyboardShortcuts: boolean
  aiPace: AiPace
  /** Display names [you, right/seat1, left/seat2] — seat index order */
  seatNames: [string, string, string]
  /** Hide seat play piles when they match the centre tray (less dual noise). */
  trayOnlyPlays: boolean
  /** Practice mode: undo last action allowed. */
  practiceMode: boolean
  /** Opt-in 加倍 phase after landlord settles. */
  allowDouble: boolean
  /** Opt-in 明牌 — landlord hand face-up. */
  mingPai: boolean
  /** Optional spoken callouts (Web Speech). */
  voiceCallouts: boolean
  /** Drag-band multi-select on peek strips. */
  dragSelect: boolean
}

export interface HistoryEntry {
  id: string
  at: number
  landlordWon: boolean
  spring: 'none' | 'spring' | 'anti'
  multiplier: number
  humanScore: number
  humanWasLandlord: boolean
  difficulty: Difficulty
  dealSeed?: number
}

export interface HistoryStats {
  games: number
  wins: number
  losses: number
  landlordGames: number
  landlordWins: number
  bestStreak: number
  currentStreak: number
}

const defaults: Settings = {
  lang: 'zh',
  difficulty: 'normal',
  showCounter: true,
  sortMode: 'rank',
  sound: true,
  tutorialDone: false,
  theme: 'teal',
  reducedMotion: false,
  highContrast: false,
  keyboardShortcuts: true,
  aiPace: 'normal',
  seatNames: ['你', '下家', '上家'],
  trayOnlyPlays: true,
  practiceMode: false,
  allowDouble: false,
  mingPai: false,
  voiceCallouts: false,
  dragSelect: true,
}

export interface SessionState {
  /** Cumulative match points for seats 0/1/2 */
  scores: [number, number, number]
}

const sessionDefaults: SessionState = {
  scores: [0, 0, 0],
}

export function loadSession(): SessionState {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (raw) return { ...sessionDefaults, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return { ...sessionDefaults }
}

export function saveSession(s: SessionState): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(s))
}

export function addDealScores(
  session: SessionState,
  deal: [number, number, number],
): SessionState {
  const scores: [number, number, number] = [
    session.scores[0] + deal[0],
    session.scores[1] + deal[1],
    session.scores[2] + deal[2],
  ]
  const next = { scores }
  saveSession(next)
  return next
}

export function resetSessionScores(): SessionState {
  const next = { scores: [0, 0, 0] as [number, number, number] }
  saveSession(next)
  return next
}

/** Localized default seat names when user has never customized. */
export function defaultSeatNames(lang: 'en' | 'zh'): [string, string, string] {
  return lang === 'zh' ? ['你', '下家', '上家'] : ['You', 'Right', 'Left']
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings> & { autoPass?: boolean }
      // Drop legacy autoPass if present
      const { autoPass: _drop, ...rest } = parsed
      void _drop
      const merged = { ...defaults, ...rest }
      if (!merged.seatNames || merged.seatNames.length !== 3) {
        merged.seatNames = defaults.seatNames
      }
      return merged
    }
  } catch {
    /* ignore */
  }
  return { ...defaults }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  return []
}

export function pushHistory(entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...loadHistory()].slice(0, 40)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
  return next
}

export function clearHistory(): HistoryEntry[] {
  localStorage.setItem(HISTORY_KEY, JSON.stringify([]))
  return []
}

export function summarizeHistory(entries: HistoryEntry[]): HistoryStats {
  let wins = 0
  let landlordGames = 0
  let landlordWins = 0
  let bestStreak = 0
  let run = 0
  for (const e of entries) {
    const won = e.humanScore > 0
    if (won) wins++
    if (e.humanWasLandlord) {
      landlordGames++
      if (won) landlordWins++
    }
  }
  const chrono = [...entries].reverse()
  for (const e of chrono) {
    if (e.humanScore > 0) {
      run++
      bestStreak = Math.max(bestStreak, run)
    } else {
      run = 0
    }
  }
  let currentStreak = 0
  for (const e of entries) {
    if (e.humanScore > 0) currentStreak++
    else break
  }
  return {
    games: entries.length,
    wins,
    losses: entries.length - wins,
    landlordGames,
    landlordWins,
    bestStreak,
    currentStreak,
  }
}
