import type { Card, Combo, GameState, Phase, Seat } from './types.ts'

/** Everything one seat may know about the table. Other hands appear only as counts. */
export interface SeatView {
  seat: Seat
  phase: Phase
  turn: Seat
  hand: Card[]
  cardsLeft: [number, number, number]
  landlord: Seat | null
  /** The three kitty cards once they are face up. */
  kitty: Card[] | null
  /** The landlord's cards when the hand is played open (明牌). */
  landlordHand: Card[] | null
  toBeat: Combo | null
  lastPlayer: Seat | null
  passCount: number
  playedPile: Card[]
  dealSeed: number
}

export function viewFrom(state: GameState, seat: Seat): SeatView {
  const { landlord } = state.bid
  const settled = state.phase !== 'call' && state.phase !== 'grab'
  const landlordHandOpen = settled && state.rules.mingPai && landlord !== null
  return {
    seat,
    phase: state.phase,
    turn: state.turn,
    hand: state.hands[seat],
    cardsLeft: [state.hands[0].length, state.hands[1].length, state.hands[2].length],
    landlord,
    kitty: settled ? state.kitty : null,
    landlordHand: landlordHandOpen ? state.hands[landlord] : null,
    toBeat: state.trick.lastCombo,
    lastPlayer: state.trick.lastPlayer,
    passCount: state.trick.passCount,
    playedPile: state.playedPile,
    dealSeed: state.dealSeed,
  }
}
