import { describe, expect, it } from 'vitest'
import { canBeat, identifyCombos } from './combo'
import { deal } from './deck'
import { generateLeads, legalMoves, selectionProblem } from './moves'
import { cards, combo } from './testCards'

const signature = (kind: string, ranks: number[]) => `${kind} ${[...ranks].sort((a, b) => a - b).join()}`

/** Every legal play found the slow, certain way: by checking every subset of the hand. */
function bruteForce(ranks: number[]): Set<string> {
  const hand = cards(ranks)
  const found = new Set<string>()
  for (let mask = 1; mask < 1 << hand.length; mask++) {
    const chosen = hand.filter((_, index) => mask & (1 << index))
    for (const { kind } of identifyCombos(chosen)) found.add(signature(kind, chosen.map(({ rank }) => rank)))
  }
  return found
}

describe('legalMoves', () => {
  it.each([
    [[3, 3, 3, 4, 4, 4, 5, 5, 6, 7, 16, 17]],
    [[6, 6, 6, 6, 9, 9, 10, 10, 11, 11, 15, 17]],
    [[3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 8, 8]],
    [[8, 9, 10, 11, 12, 13, 14, 15, 15, 15, 16, 17]],
  ])('finds every legal lead from %j', (ranks) => {
    const found = generateLeads(cards(ranks)).map((move) => signature(move.kind, move.cards.map(({ rank }) => rank)))
    expect(new Set(found)).toEqual(bruteForce(ranks))
  })

  it('offers only plays that beat the table', () => {
    const toBeat = combo(7)
    const moves = legalMoves(cards([5, 9, 9, 9, 9]), toBeat)
    expect(moves.map(({ kind }) => kind).sort()).toEqual(['bomb', 'single'])
    expect(moves.every((move) => canBeat(move, toBeat))).toBe(true)
  })
})

describe('selectionProblem', () => {
  it.each([
    ['empty', [], null],
    ['not_a_shape', [3, 5, 7], null],
    ['wrong_shape', [9, 9], [5]],
    ['wrong_shape', [3, 4, 5, 6, 7, 8], [3, 4, 5, 6, 7]],
    ['too_low', [4], [9]],
    ['too_low', [4, 4, 4, 4], [9, 9, 9, 9]],
    [null, [9], [4]],
    [null, [4, 4, 4, 4], [9]],
  ] as const)('says %s for %j against %j', (problem, selected, table) => {
    expect(selectionProblem(cards([...selected]), table ? combo(...table) : null)).toBe(problem)
  })
})

describe('deal', () => {
  it('gives out all 54 cards once', () => {
    const { hands, kitty } = deal(12)
    expect(hands.map((hand) => hand.length)).toEqual([17, 17, 17])
    expect(new Set([...hands.flat(), ...kitty].map(({ id }) => id)).size).toBe(54)
  })
})
