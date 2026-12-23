import { describe, expect, it } from 'vitest'
import { canBeat, identifyCombos, primaryCombo } from './combo'
import type { Card } from './types'

function c(rank: number, id = rank): Card {
  return { id, rank, suit: rank >= 16 ? 'J' : 'S' }
}

function cards(...ranks: number[]): Card[] {
  return ranks.map((r, i) => c(r, i + 1))
}

describe('identifyCombos', () => {
  it('reads singles pairs triples bomb rocket', () => {
    expect(primaryCombo(cards(5))?.kind).toBe('single')
    expect(primaryCombo(cards(8, 8))?.kind).toBe('pair')
    expect(primaryCombo(cards(9, 9, 9))?.kind).toBe('triple')
    expect(primaryCombo(cards(7, 7, 7, 7))?.kind).toBe('bomb')
    expect(primaryCombo(cards(16, 17))?.kind).toBe('rocket')
  })

  it('reads triple with kickers', () => {
    expect(primaryCombo(cards(9, 9, 9, 4))?.kind).toBe('triple_single')
    expect(primaryCombo(cards(9, 9, 9, 4, 4))?.kind).toBe('triple_pair')
  })

  it('reads straight and rejects 2', () => {
    expect(primaryCombo(cards(3, 4, 5, 6, 7))?.kind).toBe('straight')
    expect(identifyCombos(cards(10, 11, 12, 13, 14, 15))).toHaveLength(0)
  })

  it('reads pair chain and airplane with wings', () => {
    expect(primaryCombo(cards(3, 3, 4, 4, 5, 5))?.kind).toBe('pair_chain')
    expect(primaryCombo(cards(3, 3, 3, 4, 4, 4))?.kind).toBe('airplane')
    expect(primaryCombo(cards(3, 3, 3, 4, 4, 4, 5, 7))?.kind).toBe('airplane_singles')
    expect(primaryCombo(cards(3, 3, 3, 4, 4, 4, 5, 5, 7, 7))?.kind).toBe('airplane_pairs')
  })

  it('reads four with two', () => {
    expect(primaryCombo(cards(6, 6, 6, 6, 3, 9))?.kind).toBe('four_two_singles')
    expect(primaryCombo(cards(6, 6, 6, 6, 3, 3, 9, 9))?.kind).toBe('four_two_pairs')
  })
})

describe('canBeat', () => {
  it('compares same type and bombs', () => {
    const a = primaryCombo(cards(5))!
    const b = primaryCombo(cards(6))!
    expect(canBeat(b, a)).toBe(true)
    expect(canBeat(a, b)).toBe(false)

    const bomb = primaryCombo(cards(4, 4, 4, 4))!
    expect(canBeat(bomb, a)).toBe(true)
    const rocket = primaryCombo(cards(16, 17))!
    expect(canBeat(rocket, bomb)).toBe(true)
    expect(canBeat(bomb, rocket)).toBe(false)
  })

  it('requires matching straight length', () => {
    const s5 = primaryCombo(cards(3, 4, 5, 6, 7))!
    const s6 = primaryCombo(cards(4, 5, 6, 7, 8, 9))!
    expect(canBeat(s6, s5)).toBe(false)
  })
})
