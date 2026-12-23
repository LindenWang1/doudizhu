import { describe, expect, it } from 'vitest'
import { canBeat, identifyCombos, primaryCombo } from './combo'
import { applyBid, applyPlay, createGame } from './game'
import { legalMoves, selectionError } from './moves'
import type { Card, Combo, GameState, Seat } from './types'

function card(rank: number, id: number, suit: Card['suit'] = 'S'): Card {
  return { id, rank, suit: rank >= 16 ? 'J' : suit }
}

function forceHands(state: GameState, hands: Card[][], kitty: Card[] = []): GameState {
  return { ...state, hands, kitty: kitty.length ? kitty : state.kitty }
}

describe('edge: illegal and bombs', () => {
  it('rejects non-combo selection messaging', () => {
    const hand = [card(3, 1), card(5, 2), card(7, 3)]
    expect(selectionError(hand, null, 'en')).toMatch(/legal/i)
    expect(selectionError(hand, null, 'zh')).toMatch(/合法/)
  })

  it('bomb beats mismatched type; rocket beats bomb', () => {
    const straight = primaryCombo([
      card(3, 1),
      card(4, 2),
      card(5, 3),
      card(6, 4),
      card(7, 5),
    ])!
    const bomb = primaryCombo([card(8, 6), card(8, 7), card(8, 8), card(8, 9)])!
    const rocket = primaryCombo([card(16, 10), card(17, 11)])!
    expect(canBeat(bomb, straight)).toBe(true)
    expect(canBeat(rocket, bomb)).toBe(true)
    expect(identifyCombos([card(8, 1), card(8, 2), card(8, 3), card(8, 4)]).map((c) => c.kind)).toEqual([
      'bomb',
    ])
  })

  it('four of a kind alone is bomb not triple+kicker', () => {
    const kinds = identifyCombos([card(9, 1), card(9, 2), card(9, 3), card(9, 4)]).map((c) => c.kind)
    expect(kinds).toEqual(['bomb'])
  })
})

describe('edge: bidding paths', () => {
  it('all pass call redeals with new seed', () => {
    let s = createGame(100, 0)
    s = applyBid(s, 0, { type: 'pass_call' })
    s = applyBid(s, 1, { type: 'pass_call' })
    s = applyBid(s, 2, { type: 'pass_call' })
    expect(s.phase).toBe('call')
    expect(s.dealSeed).toBe(101)
    expect(s.bid.firstCaller).toBe(1)
  })

  it('caller grab-back after opponent grab', () => {
    let s = createGame(7, 0)
    s = applyBid(s, 0, { type: 'call' })
    expect(s.phase).toBe('grab')
    const first = s.turn
    s = applyBid(s, first, { type: 'grab' })
    expect(s.multiplier).toBe(2)
    // Continue until seat 0 can act or settled
    let guard = 0
    while (s.phase === 'grab' && s.turn !== 0 && guard++ < 5) {
      s = applyBid(s, s.turn, { type: 'pass_grab' })
    }
    if (s.phase === 'grab' && s.turn === 0) {
      s = applyBid(s, 0, { type: 'grab' })
      expect(s.multiplier).toBe(4)
      expect(s.bid.landlord).toBe(0)
    }
  })
})

describe('edge: spring / anti-spring / empty hand', () => {
  function playCombo(state: GameState, seat: Seat, combo: Combo): GameState {
    return applyPlay(state, seat, { type: 'play', combo })
  }

  it('landlord emptying hand wins; spring when farmers never played', () => {
    let s = createGame(1, 0)
    s = applyBid(s, 0, { type: 'call' })
    while (s.phase === 'grab') s = applyBid(s, s.turn, { type: 'pass_grab' })
    expect(s.phase).toBe('play')
    const landlord = s.bid.landlord!
    // Give landlord a single ace only; others keep filler
    const L = [card(14, 100)]
    const F1 = [card(3, 101), card(4, 102)]
    const F2 = [card(5, 103), card(6, 104)]
    const hands: Card[][] = [[], [], []]
    hands[landlord] = L
    hands[((landlord + 1) % 3) as Seat] = F1
    hands[((landlord + 2) % 3) as Seat] = F2
    s = forceHands({ ...s, turn: landlord, playedCounts: [0, 0, 0], landlordPlays: 0 }, hands)
    const combo = primaryCombo(L)!
    s = playCombo(s, landlord, combo)
    expect(s.phase).toBe('over')
    expect(s.landlordWon).toBe(true)
    expect(s.spring).toBe('spring')
    expect(s.multiplier).toBeGreaterThanOrEqual(2)
    expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0)
  })

  it('anti-spring when landlord only led once and farmer empties', () => {
    let s = createGame(2, 0)
    s = applyBid(s, 0, { type: 'call' })
    while (s.phase === 'grab') s = applyBid(s, s.turn, { type: 'pass_grab' })
    const landlord = s.bid.landlord!
    const farmer = ((landlord + 1) % 3) as Seat
    const other = ((landlord + 2) % 3) as Seat
    const hands: Card[][] = [[], [], []]
    hands[landlord] = [card(3, 1), card(4, 2)]
    hands[farmer] = [card(14, 3)]
    hands[other] = [card(5, 4), card(6, 5)]
    s = forceHands(
      {
        ...s,
        turn: landlord,
        playedCounts: [0, 0, 0],
        landlordPlays: 0,
        trick: { lastCombo: null, lastPlayer: null, passCount: 0, lastPassSeat: null },
      },
      hands,
    )
    s = playCombo(s, landlord, primaryCombo([card(3, 1)])!)
    // farmers pass? actually next is farmer who can play higher and empty
    expect(s.turn).toBe(farmer)
    s = playCombo(s, farmer, primaryCombo([card(14, 3)])!)
    expect(s.phase).toBe('over')
    expect(s.landlordWon).toBe(false)
    expect(s.spring).toBe('anti')
  })
})

describe('edge: legal move generation', () => {
  it('generates beats including bombs over singles', () => {
    const hand = [
      card(5, 1),
      card(9, 2),
      card(9, 3),
      card(9, 4),
      card(9, 5),
    ]
    const prev = primaryCombo([card(7, 9)])!
    const moves = legalMoves(hand, prev)
    expect(moves.some((m) => m.kind === 'single' && m.weight > 7)).toBe(true)
    expect(moves.some((m) => m.kind === 'bomb')).toBe(true)
  })

  it('airplane with wings compares by plane only', () => {
    const a = primaryCombo([
      card(3, 1),
      card(3, 2),
      card(3, 3),
      card(4, 4),
      card(4, 5),
      card(4, 6),
      card(7, 7),
      card(9, 8),
    ])!
    const b = primaryCombo([
      card(5, 11),
      card(5, 12),
      card(5, 13),
      card(6, 14),
      card(6, 15),
      card(6, 16),
      card(3, 17),
      card(8, 18),
    ])!
    expect(a.kind).toBe('airplane_singles')
    expect(canBeat(b, a)).toBe(true)
  })
})

describe('edge: pass seat tracking', () => {
  it('records lastPassSeat until next play', () => {
    let s = createGame(9, 0)
    s = applyBid(s, 0, { type: 'call' })
    while (s.phase === 'grab') s = applyBid(s, s.turn, { type: 'pass_grab' })
    const landlord = s.bid.landlord!
    const next = ((landlord + 1) % 3) as Seat
    const hands: Card[][] = [[], [], []]
    hands[landlord] = [card(3, 1), card(10, 2)]
    hands[next] = [card(4, 3), card(5, 4)]
    hands[((landlord + 2) % 3) as Seat] = [card(6, 5), card(7, 6)]
    s = forceHands(
      {
        ...s,
        turn: landlord,
        trick: { lastCombo: null, lastPlayer: null, passCount: 0, lastPassSeat: null },
      },
      hands,
    )
    s = applyPlay(s, landlord, { type: 'play', combo: primaryCombo([card(10, 2)])! })
    expect(s.turn).toBe(next)
    s = applyPlay(s, next, { type: 'pass' })
    expect(s.trick.lastPassSeat).toBe(next)
  })
})
