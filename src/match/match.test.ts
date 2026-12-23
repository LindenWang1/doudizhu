import { describe, expect, it } from 'vitest'
import { createGame, type GameState } from '../engine'
import {
  aiDelayMs,
  applySeatIntent,
  createMemoryTurnChannel,
  createMatchHost,
  createOfflineAdapters,
  fromWire,
  parseGame,
  publicView,
  serializeGame,
  toWire,
} from './index'

describe('aiDelayMs', () => {
  it('orders slow > normal > fast', () => {
    expect(aiDelayMs('slow', 'play')).toBeGreaterThan(aiDelayMs('normal', 'play'))
    expect(aiDelayMs('normal', 'play')).toBeGreaterThan(aiDelayMs('fast', 'play'))
    expect(aiDelayMs('slow', 'bid')).toBeGreaterThan(aiDelayMs('fast', 'bid'))
  })
})

describe('wire serialize', () => {
  it('round-trips GameState through JSON', () => {
    const state = createGame(42)
    const again = parseGame(serializeGame(state))
    expect(again.dealSeed).toBe(42)
    expect(again.hands[0]).toHaveLength(17)
    expect(again.kitty).toHaveLength(3)
    expect(toWire(again).v).toBe(1)
    expect(fromWire(toWire(state)).turn).toBe(state.turn)
  })

  it('publicView hides other hands', () => {
    const state = createGame(7)
    const view = publicView(state, 0)
    expect(view.hand).toHaveLength(17)
    expect(view.kitty).toBeNull()
    expect(view.seats.every((s) => s.cardCount === 17 || s.seat === 0)).toBe(true)
    expect(view.seats.map((s) => s.cardCount)).toEqual([17, 17, 17])
  })
})

describe('match host', () => {
  it('applies human bid via intent and steps AI', () => {
    let state: GameState = createGame(99)
    // Force human turn if needed by scanning — seed 99 may not be seat 0
    const channel = createMemoryTurnChannel()
    const snaps: number[] = []
    channel.onState((w) => snaps.push(w.dealSeed))

    const host = createMatchHost({
      adapters: createOfflineAdapters(0),
      channel,
      difficulty: 'easy',
      human: 0,
    })

    // Advance AI until human or over using host
    let guard = 0
    while (state.phase !== 'over' && state.turn !== 0 && guard++ < 20) {
      state = host.stepAi(state)
    }
    if (state.phase === 'call' && state.turn === 0) {
      state = host.applyHumanIntent(state, { kind: 'bid', action: { type: 'pass_call' } })
      expect(snaps.length).toBeGreaterThan(0)
    }
    expect(state.dealSeed).toBe(99)
  })

  it('rejects out-of-turn intent', () => {
    const state = createGame(1)
    const other = ((state.turn + 1) % 3) as 0 | 1 | 2
    expect(() =>
      applySeatIntent(state, other, { kind: 'bid', action: { type: 'pass_call' } }),
    ).toThrow(/Not your turn/)
  })
})
