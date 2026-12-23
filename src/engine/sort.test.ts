import { describe, expect, it } from 'vitest'
import { sortCards } from './deck'
import type { Card } from './types'

function c(rank: number, suit: Card['suit'], id: number): Card {
  return { id, rank, suit }
}

describe('sort modes', () => {
  it('sorts by rank then suit', () => {
    const hand = [c(5, 'S', 1), c(3, 'H', 2), c(5, 'D', 3), c(15, 'C', 4)]
    const sorted = sortCards(hand, 'rank')
    expect(sorted.map((x) => x.rank)).toEqual([3, 5, 5, 15])
  })

  it('sorts by suit then rank', () => {
    const hand = [c(10, 'S', 1), c(3, 'H', 2), c(14, 'C', 3), c(5, 'D', 4)]
    const sorted = sortCards(hand, 'suit')
    expect(sorted.map((x) => x.suit)).toEqual(['C', 'D', 'H', 'S'])
  })
})
