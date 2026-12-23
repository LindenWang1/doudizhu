/** What one connection may still send. It refills steadily, so a burst of taps is fine and a flood is not. */
export interface Allowance {
  left: number
  at: number
}

export const MOST_AT_ONCE = 40
export const REFILL_PER_SECOND = 4

export const fullAllowance = (now: number): Allowance => ({ left: MOST_AT_ONCE, at: now })

/** The allowance after one more message, or null when there is none left. */
export function spend({ left, at }: Allowance, now: number): Allowance | null {
  const refilled = Math.min(MOST_AT_ONCE, left + (Math.max(0, now - at) / 1000) * REFILL_PER_SECOND)
  return refilled < 1 ? null : { left: refilled - 1, at: now }
}

const groupsIn = (part: string) => part.split(':').filter(Boolean)

/**
 * Who a visitor counts as when limits are kept. One home or phone usually holds a whole block of IPv6
 * addresses, so those count by their first half.
 */
export function networkOf(address: string): string {
  if (!address.includes(':')) return address
  const [before, after = ''] = address.toLowerCase().split('::')
  const start = groupsIn(before)
  const end = groupsIn(after)
  const zeros = Array.from({ length: Math.max(0, 8 - start.length - end.length) }, () => '0')
  return [...start, ...zeros, ...end].slice(0, 4).join(':')
}
