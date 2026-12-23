import { describe, expect, it } from 'vitest'
import {
  dailySeedFromKey,
  formatDailyShare,
  localDateKey,
  todayDailySeed,
} from './dailySeed'

describe('dailySeed', () => {
  it('uses local calendar YYYY-MM-DD', () => {
    const d = new Date(2026, 2, 16, 23, 30) // local Mar 16
    expect(localDateKey(d)).toBe('2026-03-16')
  })

  it('is stable for a date key', () => {
    expect(dailySeedFromKey('2026-03-16')).toBe(dailySeedFromKey('2026-03-16'))
    expect(dailySeedFromKey('2026-03-16')).not.toBe(dailySeedFromKey('2026-03-17'))
  })

  it('todayDailySeed pairs key + seed', () => {
    const { dateKey, seed } = todayDailySeed(new Date(2026, 0, 1))
    expect(dateKey).toBe('2026-01-01')
    expect(seed).toBe(dailySeedFromKey(dateKey))
  })

  it('formats share text', () => {
    const zh = formatDailyShare({
      dateKey: '2026-03-16',
      seed: 42,
      score: 2,
      landlordWon: true,
      humanWasLandlord: false,
      lang: 'zh',
    })
    expect(zh).toContain('今日挑战')
    expect(zh).toContain('2026-03-16')
    expect(zh).toContain('+2')
  })
})
