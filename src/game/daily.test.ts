import { describe, expect, it } from 'vitest'
import { dailySeedFromKey, localDateKey } from './daily'

describe('the daily deal', () => {
  it('follows the calendar on your own clock', () => {
    expect(localDateKey(new Date(2026, 2, 16, 23, 30))).toBe('2026-03-16')
  })

  it('has one deal per date', () => {
    expect(dailySeedFromKey('2026-03-16')).toBe(dailySeedFromKey('2026-03-16'))
    expect(dailySeedFromKey('2026-03-16')).not.toBe(dailySeedFromKey('2026-03-17'))
  })
})
