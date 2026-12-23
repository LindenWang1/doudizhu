import { chooseBid, chooseDouble, choosePlay } from '../engine'
import type { Difficulty, GameState, Seat } from '../engine'
import type { SeatIntent } from './intent'

export type SeatKind = 'human' | 'ai' | 'remote'

/**
 * Player seat adapter — local human is UI-driven (submitIntent from React);
 * AI decides synchronously; remote would await channel intents.
 */
export interface SeatAdapter {
  readonly seat: Seat
  readonly kind: SeatKind
  /** AI / auto seats produce an intent when asked; human returns null (wait for UI). */
  propose?(state: GameState, difficulty: Difficulty): SeatIntent | null
}

export function createHumanAdapter(seat: Seat): SeatAdapter {
  return { seat, kind: 'human' }
}

export function createAiAdapter(seat: Seat): SeatAdapter {
  return {
    seat,
    kind: 'ai',
    propose(state, difficulty) {
      if (state.turn !== seat || state.phase === 'over') return null
      if (state.phase === 'call' || state.phase === 'grab') {
        return { kind: 'bid', action: chooseBid(state, seat, difficulty) }
      }
      if (state.phase === 'double') {
        return { kind: 'double', action: chooseDouble(state, seat, difficulty) }
      }
      if (state.phase === 'play') {
        return { kind: 'play', action: choosePlay(state, seat, difficulty) }
      }
      return null
    },
  }
}

/** Remote / network seat — never proposes; waits for channel intents. */
export function createRemoteAdapter(seat: Seat): SeatAdapter {
  return { seat, kind: 'remote' }
}

/** Default offline table: seat 0 human, 1–2 AI. */
export function createOfflineAdapters(human: Seat = 0): SeatAdapter[] {
  return ([0, 1, 2] as Seat[]).map((s) =>
    s === human ? createHumanAdapter(s) : createAiAdapter(s),
  )
}

/** Mixed table: human + remotes + AI fillers. */
export function createMixedAdapters(kinds: SeatKind[]): SeatAdapter[] {
  return kinds.map((kind, i) => {
    const seat = i as Seat
    if (kind === 'human') return createHumanAdapter(seat)
    if (kind === 'remote') return createRemoteAdapter(seat)
    return createAiAdapter(seat)
  })
}
