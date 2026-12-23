import { describe, expect, it } from 'vitest'
import { createDeck } from '../engine/deck'
import { createGame } from '../engine/game'
import { generateLeads, legalMoves } from '../engine/moves'
import { cards, midHand } from '../engine/testCards'
import type { Difficulty, GameState } from '../engine/types'
import { viewFrom } from '../engine/view'
import { countsOf } from './handValue'
import { hintsFor } from './hints'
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

  it('include an answer whenever there is a legal one, whatever the shape', () => {
    const hands = [
      [5, 5, 5, 6, 6, 6, 7, 7],
      [5, 5, 5, 6, 6, 6, 9, 9, 9, 16, 17],
      [7, 7, 7, 8, 8, 8, 9, 9, 9, 11, 11, 11],
      [6, 6, 6, 6, 9, 9, 9, 12, 12],
      [8, 9, 10, 11, 12, 13, 13, 14, 14, 15],
    ].map((ranks) => cards(ranks))
    const dealt = [1, 2, 3, 4].flatMap((seed) => createGame(seed).hands)
    const plays = [...hands, ...dealt].flatMap(generateLeads)
    const shapes = new Map(plays.map((move) => [`${move.kind} ${move.length} ${move.weight}`, move]))
    shapes.delete('rocket 1 17')
    for (const toBeat of shapes.values()) {
      for (const hand of [...hands, ...dealt]) {
        const considered = followMoves(countsOf(hand), toBeat).length > 0
        expect(considered, `${toBeat.kind} ${toBeat.weight}`).toBe(legalMoves(hand, toBeat).length > 0)
      }
    }
  })
})

describe('certain wins', () => {
  const others: [number[], number[]] = [[5, 6, 8, 8, 9, 11, 13], [4, 7, 7, 10, 12, 14]]
  const played = (state: GameState): GameState => {
    const held = countsOf(state.hands.flat())
    const playedPile = createDeck().filter(({ rank }) => held[rank]-- <= 0)
    return { ...state, playedPile }
  }
  const mine = (hand: number[], toBeat?: number[]) =>
    played(midHand({ hands: [hand, ...others], landlord: 0, turn: 0, ...(toBeat ? { toBeat: { ranks: toBeat, by: 1 } } : {}) }))

  it.each([
    ['leads the card nobody can beat first', [10, 17], undefined, [17]],
    ['bombs, then goes out', [11, 11, 11, 11, 14], [16], [11, 11, 11, 11]],
    ['uses the rocket to get the lead back', [15, 16, 17], [12, 12, 12, 5, 5], [16, 17]],
    ['plans three turns ahead', [3, 15, 17], undefined, [15]],
    ['goes out with matching wings', [5, 5, 5, 6, 6, 6, 7, 7], [3, 3, 3, 4, 4, 4, 9, 11], [5, 5, 5, 6, 6, 6, 7, 7]],
  ])('%s', (_, hand, toBeat, answer) => {
    const state = mine(hand, toBeat)
    expect(ranksPlayed(state, 'normal')).toEqual(answer)
    expect(ranksPlayed(state, 'hard')).toEqual(answer)
    expect(hintsFor(viewFrom(state, 0)).plays[0].cards.map(({ rank }) => rank).sort((a, b) => a - b)).toEqual(answer)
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
