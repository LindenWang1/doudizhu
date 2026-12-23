import { describe, expect, it } from 'vitest'
import { summarizeHistory, type HistoryEntry } from './persist'

function entry(
  partial: Partial<HistoryEntry> & { humanScore: number },
): HistoryEntry {
  return {
    id: String(Math.random()),
    at: Date.now(),
    landlordWon: partial.humanScore > 0,
    spring: 'none',
    multiplier: 2,
    humanWasLandlord: false,
    difficulty: 'normal',
    ...partial,
  }
}

describe('summarizeHistory', () => {
  it('counts wins and streaks (newest first)', () => {
    const list = [
      entry({ humanScore: 2 }),
      entry({ humanScore: 1 }),
      entry({ humanScore: -1 }),
      entry({ humanScore: 3, humanWasLandlord: true }),
    ]
    const s = summarizeHistory(list)
    expect(s.games).toBe(4)
    expect(s.wins).toBe(3)
    expect(s.losses).toBe(1)
    expect(s.currentStreak).toBe(2)
    expect(s.bestStreak).toBe(2)
    expect(s.landlordGames).toBe(1)
    expect(s.landlordWins).toBe(1)
  })
})
