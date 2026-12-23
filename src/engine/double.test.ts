import { describe, expect, it } from 'vitest'
import { applyBid, applyDouble, createGame } from './game'

describe('加倍 / 明牌 rules', () => {
  it('enters double phase when allowDouble', () => {
    let s = createGame(1, 0, { allowDouble: true, mingPai: true })
    s = applyBid(s, 0, { type: 'call' })
    // Force settle by grabbing none
    while (s.phase === 'grab') {
      s = applyBid(s, s.turn, { type: 'pass_grab' })
    }
    expect(s.phase).toBe('double')
    expect(s.rules.mingPai).toBe(true)
    expect(s.hands[s.bid.landlord!]).toHaveLength(20)
  })

  it('doubling multiplies then starts play', () => {
    let s = createGame(1, 0, { allowDouble: true, mingPai: false })
    s = applyBid(s, 0, { type: 'call' })
    while (s.phase === 'grab') s = applyBid(s, s.turn, { type: 'pass_grab' })
    expect(s.phase).toBe('double')
    const first = s.turn
    s = applyDouble(s, first, { type: 'double' })
    expect(s.multiplier).toBe(2)
    // finish remaining
    while (s.phase === 'double') {
      s = applyDouble(s, s.turn, { type: 'pass_double' })
    }
    expect(s.phase).toBe('play')
    expect(s.turn).toBe(s.bid.landlord)
  })
})
