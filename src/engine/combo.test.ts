import { describe, expect, it } from 'vitest'
import { canBeat, identifyCombos } from './combo'
import { cards, combo } from './testCards'
import type { ComboKind } from './types'

const kindsOf = (...ranks: number[]) => identifyCombos(cards(ranks)).map(({ kind }) => kind)

const LEGAL: [ComboKind, number[]][] = [
  ['single', [5]],
  ['pair', [8, 8]],
  ['triple', [9, 9, 9]],
  ['triple_single', [9, 9, 9, 4]],
  ['triple_pair', [9, 9, 9, 4, 4]],
  ['triple_single', [15, 15, 15, 17]],
  ['straight', [3, 4, 5, 6, 7]],
  ['straight', [10, 11, 12, 13, 14]],
  ['pair_chain', [3, 3, 4, 4, 5, 5]],
  ['airplane', [13, 13, 13, 14, 14, 14]],
  ['airplane_singles', [3, 3, 3, 4, 4, 4, 5, 7]],
  ['airplane_singles', [3, 3, 3, 4, 4, 4, 9, 9]],
  ['airplane_singles', [3, 3, 3, 4, 4, 4, 15, 17]],
  ['airplane_pairs', [3, 3, 3, 4, 4, 4, 5, 5, 7, 7]],
  ['four_two_singles', [6, 6, 6, 6, 3, 9]],
  ['four_two_singles', [6, 6, 6, 6, 3, 17]],
  ['four_two_pairs', [6, 6, 6, 6, 3, 3, 9, 9]],
  ['bomb', [7, 7, 7, 7]],
  ['rocket', [16, 17]],
]

const ILLEGAL: [string, number[]][] = [
  ['two different cards', [5, 6]],
  ['a straight of four', [3, 4, 5, 6]],
  ['a straight with a two', [11, 12, 13, 14, 15]],
  ['two pairs in a row', [3, 3, 4, 4]],
  ['an airplane with twos', [14, 14, 14, 15, 15, 15]],
  ['an airplane carrying both jokers', [3, 3, 3, 4, 4, 4, 16, 17]],
  ['an airplane carrying a card and a pair', [3, 3, 3, 4, 4, 4, 6, 7, 7]],
  ['an airplane carrying four of a kind as two pairs', [3, 3, 3, 4, 4, 4, 7, 7, 7, 7]],
  ['an airplane carrying its own rank', [3, 3, 3, 3, 4, 4, 4, 5]],
  ['four with one pair', [6, 6, 6, 6, 9, 9]],
  ['four with both jokers', [6, 6, 6, 6, 16, 17]],
  ['four with another four', [8, 8, 8, 8, 5, 5, 5, 5]],
]

describe('identifyCombos', () => {
  it.each(LEGAL)('reads %s from %j', (kind, ranks) => {
    expect(kindsOf(...ranks)).toContain(kind)
  })

  it.each(ILLEGAL)('rejects %s', (_, ranks) => {
    expect(kindsOf(...ranks)).toEqual([])
  })

  it('reads four of a kind only as a bomb', () => {
    expect(kindsOf(9, 9, 9, 9)).toEqual(['bomb'])
  })

  it('offers both readings when three triples could carry a fourth', () => {
    const lengths = identifyCombos(cards([3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6]))
    expect(lengths.map(({ kind, length, weight }) => [kind, length, weight])).toEqual([
      ['airplane', 4, 6],
      ['airplane_singles', 3, 6],
      ['airplane_singles', 3, 5],
    ])
  })
})

describe('canBeat', () => {
  it('compares the main cards and ignores what they carry', () => {
    expect(canBeat(combo(9, 9, 9, 3), combo(8, 8, 8, 14))).toBe(true)
    expect(canBeat(combo(5, 5, 5, 6, 6, 6, 3, 8), combo(3, 3, 3, 4, 4, 4, 7, 9))).toBe(true)
  })

  it('needs the same shape and length', () => {
    expect(canBeat(combo(4, 5, 6, 7, 8, 9), combo(3, 4, 5, 6, 7))).toBe(false)
    expect(canBeat(combo(9, 9), combo(5))).toBe(false)
    expect(canBeat(combo(6), combo(6))).toBe(false)
  })

  it('lets bombs beat other shapes and the rocket beat everything', () => {
    const bomb = combo(4, 4, 4, 4)
    expect(canBeat(bomb, combo(10, 11, 12, 13, 14))).toBe(true)
    expect(canBeat(bomb, combo(14, 14, 14, 14, 3, 5))).toBe(true)
    expect(canBeat(combo(5, 5, 5, 5), bomb)).toBe(true)
    expect(canBeat(bomb, combo(5, 5, 5, 5))).toBe(false)
    expect(canBeat(combo(16, 17), combo(15, 15, 15, 15))).toBe(true)
    expect(canBeat(combo(15, 15, 15, 15), combo(16, 17))).toBe(false)
  })
})
