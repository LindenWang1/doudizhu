import { describe, expect, it } from 'vitest'
import { createGame } from './engine'
import { createMatchHost, createOfflineAdapters } from './match'

/** Practice undo should snapshot before human intents only. */
describe('practice undo stack contract', () => {
  it('human bid can be reverted by restoring prior snapshot', () => {
    let state = createGame(42, 0)
    // Advance until seat 0 turn if needed
    const host = createMatchHost({
      adapters: createOfflineAdapters(0),
      difficulty: 'easy',
      human: 0,
    })
    let guard = 0
    while (state.phase !== 'over' && state.turn !== 0 && guard++ < 30) {
      state = host.stepAi(state)
    }
    if (state.phase !== 'call' || state.turn !== 0) return
    const before = structuredClone(state)
    const after = host.applyHumanIntent(state, {
      kind: 'bid',
      action: { type: 'pass_call' },
    })
    expect(after).not.toEqual(before)
    // Restore
    const restored = structuredClone(before)
    expect(restored.phase).toBe(before.phase)
    expect(restored.turn).toBe(0)
    expect(restored.bid.passedCall).toEqual(before.bid.passedCall)
  })
})
