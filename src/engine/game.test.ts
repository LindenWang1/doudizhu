import { describe, expect, it } from 'vitest'
import { selfPlayDeal } from './ai'
import { createDeck } from './deck'
import { applyBid, createGame } from './game'

describe('deck', () => {
  it('has 54 cards', () => {
    expect(createDeck()).toHaveLength(54)
  })
})

describe('bidding', () => {
  it('call then all pass grab settles landlord', () => {
    let s = createGame(1, 0)
    s = applyBid(s, 0, { type: 'call' })
    expect(s.phase).toBe('grab')
    s = applyBid(s, s.turn, { type: 'pass_grab' })
    if (s.phase === 'grab') s = applyBid(s, s.turn, { type: 'pass_grab' })
    expect(s.phase).toBe('play')
    expect(s.bid.landlord).toBe(0)
    expect(s.hands[0]).toHaveLength(20)
    expect(s.hands[1]).toHaveLength(17)
    // Kitty merged and sorted by rank into hand
    for (let i = 1; i < s.hands[0].length; i++) {
      expect(s.hands[0][i].rank).toBeGreaterThanOrEqual(s.hands[0][i - 1].rank)
    }
  })

  it('grab doubles multiplier', () => {
    let s = createGame(2, 0)
    s = applyBid(s, 0, { type: 'call' })
    const grabber = s.turn
    s = applyBid(s, grabber, { type: 'grab' })
    expect(s.multiplier).toBe(2)
    expect(s.bid.landlord).toBe(grabber)
  })
})

describe('self-play', () => {
  it('finishes deals without throwing', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = selfPlayDeal(seed, 'normal')
      expect(s.phase).toBe('over')
      expect(s.winner).not.toBeNull()
      expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0)
      const totalCards =
        s.hands[0].length + s.hands[1].length + s.hands[2].length + s.playedCounts.reduce((a, b) => a + b, 0)
      // winner emptied; all cards accounted in hands + played
      expect(totalCards).toBe(54)
    }
  })
})
