import { beforeEach, describe, expect, it } from 'vitest'
import {
  addDealScores,
  defaultSeatNames,
  loadSession,
  resetSessionScores,
  type SessionState,
} from './persist'

const mem = new Map<string, string>()

beforeEach(() => {
  mem.clear()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v)
      },
      removeItem: (k: string) => {
        mem.delete(k)
      },
    },
  })
})

describe('session scores', () => {
  it('accumulates deal deltas and persists', () => {
    const s0: SessionState = { scores: [0, 0, 0] }
    const s1 = addDealScores(s0, [2, -1, -1])
    expect(s1.scores).toEqual([2, -1, -1])
    expect(loadSession().scores).toEqual([2, -1, -1])
    const s2 = addDealScores(s1, [-4, 2, 2])
    expect(s2.scores).toEqual([-2, 1, 1])
    expect(resetSessionScores().scores).toEqual([0, 0, 0])
  })

  it('default names match language', () => {
    expect(defaultSeatNames('en')).toEqual(['You', 'Right', 'Left'])
    expect(defaultSeatNames('zh')).toEqual(['你', '下家', '上家'])
  })
})
