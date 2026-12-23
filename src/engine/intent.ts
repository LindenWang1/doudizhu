import { applyBid, applyDouble, applyPlay } from './game.ts'
import type { BidAction, DoubleAction, GameState, PlayAction, Seat } from './types.ts'

/** What a seat wants to do, whoever is sitting there. */
export type SeatIntent =
  | { kind: 'bid'; action: BidAction }
  | { kind: 'double'; action: DoubleAction }
  | { kind: 'play'; action: PlayAction }

export function applyIntent(state: GameState, seat: Seat, intent: SeatIntent): GameState {
  if (intent.kind === 'bid') return applyBid(state, seat, intent.action)
  if (intent.kind === 'double') return applyDouble(state, seat, intent.action)
  return applyPlay(state, seat, intent.action)
}
