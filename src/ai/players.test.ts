import { describe, expect, it } from 'vitest'
import { createGame } from '../engine/game'
import { generateLeads, legalMoves } from '../engine/moves'
import { combo, midHand } from '../engine/testCards'
import type { Difficulty, GameState } from '../engine/types'
import { viewFrom } from '../engine/view'
import { countsOf } from './handValue'
import { guessHands } from './lookahead'
import { followMoves, leadMoves, type RankMove } from './moves'
import { choosePlay, playComputerTurn } from './players'

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard']

function playOut(seed: number, difficulty: Difficulty): GameState {
  let state = createGame(seed)
  while (state.phase !== 'over') state = playComputerTurn(state, difficulty)
  return state
}

function ranksPlayed(state: GameState, difficulty: Difficulty): number[] | 'pass' {
  const action = choosePlay(viewFrom(state, state.turn), difficulty)
  return action.type === 'pass' ? 'pass' : action.combo.cards.map(({ rank }) => rank).sort((a, b) => a - b)
}

const signature = (kind: string, weight: number, length: number, ranks: number[]) =>
  [kind, weight, length, ...[...ranks].sort((a, b) => a - b)].join()
const moveSignature = (move: RankMove) => signature(move.kind, move.weight, move.length, move.ranks)

describe('the plays the computer considers', () => {
  it.each([1, 2, 3, 4, 5, 6])('are all legal in deal %i', (seed) => {
    const { hands, kitty } = createGame(seed)
    const hand = [...hands[0], ...kitty]
    const leads = generateLeads(hand)
    const legal = new Set(
      leads.map((move) => signature(move.kind, move.weight, move.length, move.cards.map(({ rank }) => rank))),
    )
    expect(leadMoves(countsOf(hand)).filter((move) => !legal.has(moveSignature(move)))).toEqual([])
  })

  it('always include an answer when a legal one exists', () => {
    const { hands } = createGame(9)
    for (const toBeat of [combo(3), combo(6, 6), combo(3, 4, 5, 6, 7), combo(5, 5, 5, 4), combo(3, 3, 4, 4, 5, 5)]) {
      for (const hand of hands) {
        const considered = followMoves(countsOf(hand), toBeat).length > 0
        expect(considered).toBe(legalMoves(hand, toBeat).length > 0)
      }
    }
  })
})

describe('computer players', () => {
  it.each(LEVELS)('%s finishes full hands with every card accounted for', (difficulty) => {
    const deals = difficulty === 'hard' ? 1 : 40
    for (let seed = 1; seed <= deals; seed++) {
      const state = playOut(seed * 97, difficulty)
      expect(state.scores.reduce((sum, score) => sum + score, 0)).toBe(0)
      expect(state.playedPile.length + state.hands.flat().length).toBe(54)
    }
  })

  it.each(LEVELS)('%s plays the same deal the same way every time', (difficulty) => {
    expect(playOut(4242, difficulty)).toEqual(playOut(4242, difficulty))
  })

  it.each(LEVELS)('%s goes out when the whole hand is one play', (difficulty) => {
    const state = midHand({ hands: [[7, 7, 7, 3], [14, 14], [9, 10]], toBeat: { ranks: [6, 6, 6, 4], by: 1 } })
    expect(ranksPlayed({ ...state, bid: { ...state.bid, landlord: 1 } }, difficulty)).toEqual([3, 7, 7, 7])
  })

  it.each(['normal', 'hard'] as const)('%s never bombs a partner who is about to go out', (difficulty) => {
    const state = midHand({
      hands: [[3, 5], [4, 4, 4, 4, 8, 9], [6]],
      landlord: 0,
      turn: 1,
      toBeat: { ranks: [14], by: 2 },
    })
    expect(ranksPlayed(state, difficulty)).toBe('pass')
  })

  it.each(['normal', 'hard'] as const)('%s keeps a single away from an enemy holding one card', (difficulty) => {
    const state = midHand({ hands: [[8], [4, 9, 9, 13], [3, 5, 6, 7, 10]], landlord: 0, turn: 1 })
    expect(ranksPlayed(state, difficulty)).toEqual([9, 9])
  })

  it('guesses hidden hands without contradicting what is known', () => {
    let state = createGame(77)
    while (state.playedPile.length < 12) state = playComputerTurn(state, 'normal')
    const landlord = state.bid.landlord!
    const seat = state.turn
    const guess = guessHands(viewFrom(state, seat), landlord, () => 0.5)
    expect(guess[seat]).toEqual(countsOf(state.hands[seat]))
    expect(guess.map((counts) => counts.reduce((sum, count) => sum + count, 0))).toEqual(state.hands.map((hand) => hand.length))
    const total = guess.reduce((sum, counts) => sum.map((count, rank) => count + counts[rank]) as typeof sum, countsOf(state.playedPile))
    expect(total).toEqual(countsOf([...state.hands.flat(), ...state.playedPile]))
  })
})
