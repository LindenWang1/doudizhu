import { describe, expect, it } from 'vitest'
import { fullAllowance, MOST_AT_ONCE, networkOf, REFILL_PER_SECOND, spend, type Allowance } from './limits'

/** Sends until nothing is left, and says how many got through. */
function flood(start: Allowance, now: number): number {
  let sent = 0
  for (let left = spend(start, now); left; left = spend(left, now)) sent += 1
  return sent
}

describe('how much one connection may send', () => {
  it('allows a burst, then stops', () => {
    expect(flood(fullAllowance(0), 0)).toBe(MOST_AT_ONCE)
  })

  it('refills with time, but never past full', () => {
    const empty = { left: 0, at: 0 }
    expect(spend(empty, 10)).toBeNull()
    expect(flood(empty, 2000)).toBe(2 * REFILL_PER_SECOND)
    expect(flood(empty, 3_600_000)).toBe(MOST_AT_ONCE)
  })
})

describe('who a visitor counts as', () => {
  it('keeps IPv4 addresses apart and groups an IPv6 block', () => {
    expect(networkOf('203.0.113.9')).toBe('203.0.113.9')
    expect(networkOf('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2')
    expect(networkOf('2001:DB8:1:2::7')).toBe('2001:db8:1:2')
    expect(networkOf('2001:db8::7')).toBe('2001:db8:0:0')
    expect(networkOf('2001::2:3:4:5:6:7')).toBe('2001:0:2:3')
    expect(networkOf('2001:db8:1:3::7')).not.toBe(networkOf('2001:db8:1:2::7'))
  })
})
