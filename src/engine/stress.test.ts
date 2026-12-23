import { describe, expect, it } from 'vitest'
import { selfPlayDeal } from './ai'

describe('stress self-play', () => {
  it('finishes 80 deals zero-sum with conserved cards', () => {
    for (let seed = 200; seed < 280; seed++) {
      const s = selfPlayDeal(seed, seed % 3 === 0 ? 'hard' : seed % 3 === 1 ? 'easy' : 'normal')
      expect(s.phase).toBe('over')
      expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0)
      const total =
        s.hands[0].length +
        s.hands[1].length +
        s.hands[2].length +
        s.playedCounts.reduce((a, b) => a + b, 0)
      expect(total).toBe(54)
      expect(s.playedPile.length).toBe(s.playedCounts.reduce((a, b) => a + b, 0))
    }
  })
})
