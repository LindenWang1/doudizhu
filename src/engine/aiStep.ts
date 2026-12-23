import { chooseBid, chooseDouble, choosePlay } from './ai'
import { applyBid, applyDouble, applyPlay } from './game'
import type { Difficulty, GameState, Seat } from './types'

/** Advance exactly one AI seat action (clearer table pacing; safer under StrictMode). */
export function stepAiOnce(
  state: GameState,
  difficulty: Difficulty,
  human: Seat = 0,
): GameState {
  if (state.phase === 'over' || state.turn === human) return state
  if (state.phase === 'call' || state.phase === 'grab') {
    return applyBid(state, state.turn, chooseBid(state, state.turn, difficulty))
  }
  if (state.phase === 'double') {
    return applyDouble(state, state.turn, chooseDouble(state, state.turn, difficulty))
  }
  if (state.phase === 'play') {
    return applyPlay(state, state.turn, choosePlay(state, state.turn, difficulty))
  }
  return state
}
