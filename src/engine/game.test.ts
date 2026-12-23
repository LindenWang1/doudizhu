import { describe, expect, it } from 'vitest'
import { applyBid, applyDouble, applyPlay, createGame, partnerOf } from './game'
import { combo, midHand } from './testCards'
import type { BidAction, GameState, Seat } from './types'
import { viewFrom } from './view'

function bids(state: GameState, ...types: BidAction['type'][]): GameState {
  return types.reduce((current, type) => applyBid(current, current.turn, { type }), state)
}

function playRanks(state: GameState, ...ranks: number[]): GameState {
  const hand = [...state.hands[state.turn]]
  const chosen = ranks.map((rank) => hand.splice(hand.findIndex((card) => card.rank === rank), 1)[0])
  return applyPlay(state, state.turn, { type: 'play', combo: { ...combo(...ranks), cards: chosen } })
}

const pass = (state: GameState) => applyPlay(state, state.turn, { type: 'pass' })

describe('calling and grabbing', () => {
  it('gives the kitty to the caller when nobody grabs', () => {
    const state = bids(createGame(1, 0), 'call', 'pass_grab', 'pass_grab')
    expect(state.phase).toBe('play')
    expect(state.bid.landlord).toBe(0)
    expect(state.turn).toBe(0)
    expect(state.multiplier).toBe(1)
    expect(state.hands.map((hand) => hand.length)).toEqual([20, 17, 17])
  })

  it('doubles for every grab and lets the caller grab back once', () => {
    const state = bids(createGame(1, 0), 'call', 'grab', 'grab', 'grab')
    expect(state.phase).toBe('play')
    expect(state.bid.landlord).toBe(0)
    expect(state.multiplier).toBe(8)
  })

  it('keeps the last grabber when the caller lets it go', () => {
    const state = bids(createGame(1, 0), 'call', 'grab', 'pass_grab', 'pass_grab')
    expect(state.bid.landlord).toBe(1)
    expect(state.multiplier).toBe(2)
  })

  it('never asks a seat that declined to call', () => {
    const state = bids(createGame(1, 0), 'pass_call', 'call')
    expect(state.turn).toBe(2)
    expect(bids(state, 'pass_grab').bid.landlord).toBe(1)
  })

  it('makes the last seat landlord at once when the others declined', () => {
    const state = bids(createGame(1, 0), 'pass_call', 'pass_call', 'call')
    expect(state.phase).toBe('play')
    expect(state.bid.landlord).toBe(2)
  })

  it('deals again with the same rules when everyone declines', () => {
    const rules = { allowDouble: true, mingPai: true }
    const state = bids(createGame(100, 0, rules), 'pass_call', 'pass_call', 'pass_call')
    expect(state.phase).toBe('call')
    expect(state.dealSeed).toBe(101)
    expect(state.turn).toBe(1)
    expect(state.rules).toEqual(rules)
  })

  it('refuses a seat acting out of turn', () => {
    expect(() => applyBid(createGame(1, 0), 1, { type: 'call' })).toThrow('Not your turn')
  })
})

describe('doubling', () => {
  const opened = () => bids(createGame(1, 0, { allowDouble: true, mingPai: false }), 'call', 'pass_grab', 'pass_grab')

  it('asks each seat once and then the landlord leads', () => {
    let state = opened()
    expect(state.phase).toBe('double')
    state = applyDouble(state, 0, { type: 'double' })
    state = applyDouble(state, 1, { type: 'pass_double' })
    state = applyDouble(state, 2, { type: 'double' })
    expect(state.phase).toBe('play')
    expect(state.turn).toBe(0)
    expect(state.multiplier).toBe(4)
    expect(state.doubled).toEqual([true, false, true])
  })

  it('refuses a seat doubling out of turn', () => {
    expect(() => applyDouble(opened(), 2, { type: 'double' })).toThrow('Not your turn')
  })
})

describe('playing', () => {
  it('returns the lead after two passes and remembers what each seat did', () => {
    let state = midHand({ hands: [[3, 10], [4, 5], [6, 7]] })
    state = playRanks(state, 10)
    state = pass(state)
    expect(state.trick.lastCombo?.weight).toBe(10)
    state = pass(state)
    expect(state.turn).toBe(0)
    expect(state.trick.lastCombo).toBeNull()
    expect(state.seatActions.map((action) => action?.type)).toEqual(['play', 'pass', 'pass'])
  })

  it('refuses to pass the lead, play cards not held or play too low', () => {
    const state = midHand({ hands: [[3, 10], [4, 5], [6, 7]] })
    expect(() => pass(state)).toThrow('Cannot pass when leading')
    expect(() => applyPlay(state, 0, { type: 'play', combo: combo(9) })).toThrow('Cards not in hand')
    expect(() => playRanks(playRanks(state, 10), 5)).toThrow('Illegal play')
  })

  it('judges the cards themselves, not the shape a player claims', () => {
    const state = midHand({ hands: [[3, 5, 9], [4], [6]] })
    const [three, five] = state.hands[0]
    const claimed = { kind: 'rocket', cards: [three, five], weight: 17, length: 1 } as const
    expect(() => applyPlay(state, 0, { type: 'play', combo: { ...claimed, cards: [...claimed.cards] } })).toThrow('Illegal play')
  })

  it('refuses the same card played twice', () => {
    const state = midHand({ hands: [[9, 5], [4], [6]] })
    const [nine] = state.hands[0]
    const doubledUp = { ...combo(9, 9), cards: [nine, nine] }
    expect(() => applyPlay(state, 0, { type: 'play', combo: doubledUp })).toThrow('Cards not in hand')
  })
})

describe('scoring', () => {
  it('doubles for a spring when no farmer played', () => {
    const state = playRanks(midHand({ hands: [[14], [3, 4], [5, 6]] }), 14)
    expect(state.spring).toBe('spring')
    expect(state.scores).toEqual([4, -2, -2])
  })

  it('doubles for an anti-spring when the landlord only led once', () => {
    const state = playRanks(playRanks(midHand({ hands: [[3, 4], [14], [5, 6]] }), 3), 14)
    expect(state.spring).toBe('anti')
    expect(state.scores).toEqual([-4, 2, 2])
  })

  it('doubles for a bomb and for the rocket', () => {
    let state = midHand({ hands: [[3, 16, 17], [4, 4, 4, 4, 9], [5, 6]] })
    state = pass(playRanks(playRanks(state, 3), 4, 4, 4, 4))
    state = playRanks(state, 16, 17)
    expect(state.multiplier).toBe(4)
    expect(state.bombsPlayed).toBe(2)
    expect(state.scores).toEqual([8, -4, -4])
  })
})

describe('what a seat can see', () => {
  it('hides other hands and the kitty until the landlord is settled', () => {
    const before = viewFrom(createGame(1, 0), 1)
    expect(before.kitty).toBeNull()
    expect(before.cardsLeft).toEqual([17, 17, 17])
    const settled = bids(createGame(1, 0), 'call', 'pass_grab', 'pass_grab')
    const view = viewFrom(settled, 1)
    expect(view.kitty).toHaveLength(3)
    expect(view.landlordHand).toBeNull()
    const visible = new Set([...view.hand, ...view.kitty!].map(({ id }) => id))
    const hidden = settled.hands[2].filter(({ id }) => !visible.has(id))
    expect(hidden.every(({ id }) => !JSON.stringify(view).includes(`"id":${id},`))).toBe(true)
  })

  it('pairs up the two farmers', () => {
    const state = midHand({ hands: [[3], [4], [5]], landlord: 1 })
    expect(([0, 1, 2] as Seat[]).map((seat) => partnerOf(state, seat))).toEqual([2, null, 0])
  })
})
