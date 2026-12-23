import type { Difficulty, GameState } from '../engine'

const KEEP = 200

export interface HistoryEntry {
  id: string
  at: number
  landlordWon: boolean
  spring: GameState['spring']
  multiplier: number
  humanScore: number
  humanWasLandlord: boolean
  difficulty: Difficulty
  dealSeed?: number
  /** Set when the hand was that day's shared deal. */
  dailyKey?: string
}

export interface HistoryStats {
  games: number
  wins: number
  landlordGames: number
  landlordWins: number
  bestStreak: number
  currentStreak: number
}

export function addEntry(history: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...history].slice(0, KEEP)
}

const won = (entry: HistoryEntry) => entry.humanScore > 0

/** Entries come newest first. */
export function summarizeHistory(entries: HistoryEntry[]): HistoryStats {
  const asLandlord = entries.filter((entry) => entry.humanWasLandlord)
  const firstLoss = entries.findIndex((entry) => !won(entry))
  let run = 0
  let bestStreak = 0
  for (const entry of entries) {
    run = won(entry) ? run + 1 : 0
    bestStreak = Math.max(bestStreak, run)
  }
  return {
    games: entries.length,
    wins: entries.filter(won).length,
    landlordGames: asLandlord.length,
    landlordWins: asLandlord.filter(won).length,
    bestStreak,
    currentStreak: firstLoss === -1 ? entries.length : firstLoss,
  }
}

/** The first finished try at a day's deal is the one that counts. */
export function dailyResult(entries: HistoryEntry[], dateKey: string): HistoryEntry | null {
  return entries.findLast((entry) => entry.dailyKey === dateKey) ?? null
}
