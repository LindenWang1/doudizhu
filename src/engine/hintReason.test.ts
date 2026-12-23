import { describe, expect, it } from 'vitest'
import { identifyCombos } from './combo'
import { hintReason } from './hintReason'
import type { Card, GameState } from './types'

function card(id: number, rank: number, suit: Card['suit'] = 'S'): Card {
  return { id, rank, suit }
}

function playState(hand: Card[], prev: Card[] | null): GameState {
  const lastCombo = prev ? identifyCombos(prev)[0] ?? null : null
  return {
    phase: 'play',
    hands: [hand, [], []],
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

describe('hintReason', () => {
  it('explains unbeatable rocket', () => {
    const s = playState(
      [card(3, 5, 'S')],
      [card(16, 16, 'J'), card(17, 17, 'J')],
    )
    expect(s.trick.lastCombo?.kind).toBe('rocket')
    expect(hintReason(s, 0, [], 'en')).toMatch(/Rocket|pass/i)
    expect(hintReason(s, 0, [], 'zh')).toMatch(/火箭|不出/)
  })

  it('explains shape mismatch when following a pair', () => {
    const s = playState(
      [card(5, 5, 'S'), card(6, 6, 'H'), card(7, 7, 'D')],
      [card(8, 8, 'S'), card(9, 8, 'H')],
    )
    expect(s.trick.lastCombo?.kind).toBe('pair')
    const msg = hintReason(s, 0, [card(5, 5, 'S')], 'en')
    expect(msg.toLowerCase()).toMatch(/shape|beat|pair|bomb|pass|nothing/)
  })
})
