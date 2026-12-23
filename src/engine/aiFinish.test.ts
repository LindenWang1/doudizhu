import { describe, expect, it } from 'vitest'
import { choosePlay } from './ai'
import { identifyCombos } from './combo'
import type { Card, GameState } from './types'

function card(id: number, rank: number, suit: Card['suit'] = 'S'): Card {
  return { id, rank, suit }
}

function bareState(hand: Card[], prev: Card[] | null): GameState {
  const lastCombo = prev ? identifyCombos(prev)[0] ?? null : null
  return {
    phase: 'play',
    hands: [hand, [card(90, 14), card(91, 14)], [card(92, 9)]],
    kitty: [],
    turn: 0,
    bid: {
      firstCaller: 0,
      calledBy: 0,
      grabTurn: null,
      grabDone: [],
      passedCall: [],
      landlord: 1,
    },
    trick: {
      lastCombo,
      lastPlayer: lastCombo ? 1 : null,
      passCount: 0,
      lastPassSeat: null,
    },
    multiplier: 1,
    grabCount: 0,
    bombsPlayed: 0,
    playedCounts: [0, 0, 0],
    landlordPlays: 1,
    winner: null,
    landlordWon: null,
    spring: 'none',
    scores: [0, 0, 0],
    dealSeed: 1,
    playedPile: [],
    rules: { allowDouble: false, mingPai: false },
    doubleDone: [],
    doubled: [false, false, false],
  }
}

describe('hard AI finish', () => {
  it('leads a finisher when the whole hand is a legal combo', () => {
    const hand = [card(1, 5, 'S'), card(2, 5, 'H')]
    const action = choosePlay(bareState(hand, null), 0, 'hard')
    expect(action.type).toBe('play')
    if (action.type === 'play') expect(action.combo.cards).toHaveLength(2)
  })

  it('beats with a dump that nearly empties a short hand', () => {
    const hand = [
      card(1, 7, 'S'),
      card(2, 7, 'H'),
      card(3, 7, 'D'),
      card(4, 3, 'C'),
    ]
    const prev = [card(10, 6, 'S'), card(11, 6, 'H'), card(12, 6, 'D'), card(13, 4, 'C')]
    const action = choosePlay(bareState(hand, prev), 0, 'hard')
    expect(action.type).toBe('play')
    if (action.type === 'play') expect(action.combo.cards.length).toBeGreaterThanOrEqual(3)
  })
})
