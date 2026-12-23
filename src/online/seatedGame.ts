import { SEATS, type Card, type GameState, type Seat } from '../engine/types.ts'
import type { PerSeat } from './protocol.ts'

/** Where a seat sits when counted from the viewer, who is seat 0. */
export const seatFrom = (viewer: Seat, seat: Seat) => ((seat - viewer + 3) % 3) as Seat

/** The seat at the real table for one counted from the viewer. */
export const seatAt = (viewer: Seat, relative: Seat) => ((relative + viewer) % 3) as Seat

export const turnedTo = <T>(viewer: Seat, values: readonly T[]) =>
  SEATS.map((relative) => values[seatAt(viewer, relative)]) as PerSeat<T>

const FIRST_BLANK = { hands: -1, kitty: -101 }

/** Face-down cards. Negative numbers keep them apart from every real card. */
const blanks = (count: number, first: number): Card[] =>
  Array.from({ length: count }, (_, index) => ({ id: first - index, rank: 0, suit: 'J' }))

function handsSeenFrom(state: GameState, viewer: Seat): Card[][] {
  const openHand = state.rules.mingPai && state.phase === 'play' ? state.bid.landlord : null
  const mayLook = (seat: Seat) => seat === viewer || seat === openHand || state.phase === 'over'
  return turnedTo(viewer, state.hands).map((hand, relative) =>
    mayLook(seatAt(viewer, relative as Seat)) ? hand : blanks(hand.length, FIRST_BLANK.hands - relative * 20),
  )
}

/** The hand as one player sees it: that player is seat 0, and cards they can't see are blank. */
export function gameSeenFrom(state: GameState, viewer: Seat): GameState {
  const { bid, trick } = state
  const from = (seat: Seat) => seatFrom(viewer, seat)
  const fromOrNull = (seat: Seat | null) => (seat === null ? null : from(seat))
  const kittyIsUp = state.phase !== 'call' && state.phase !== 'grab'
  return {
    phase: state.phase,
    hands: handsSeenFrom(state, viewer),
    kitty: kittyIsUp ? state.kitty : blanks(state.kitty.length, FIRST_BLANK.kitty),
    turn: from(state.turn),
    bid: {
      firstCaller: from(bid.firstCaller),
      calledBy: fromOrNull(bid.calledBy),
      grabDone: bid.grabDone.map(from),
      passedCall: bid.passedCall.map(from),
      landlord: fromOrNull(bid.landlord),
    },
    trick: { ...trick, lastPlayer: fromOrNull(trick.lastPlayer) },
    seatActions: turnedTo(viewer, state.seatActions),
    multiplier: state.multiplier,
    grabCount: state.grabCount,
    bombsPlayed: state.bombsPlayed,
    playedCounts: turnedTo(viewer, state.playedCounts),
    landlordPlays: state.landlordPlays,
    winner: fromOrNull(state.winner),
    landlordWon: state.landlordWon,
    spring: state.spring,
    scores: turnedTo(viewer, state.scores),
    dealSeed: 0,
    playedPile: state.playedPile,
    rules: state.rules,
    doubleDone: state.doubleDone.map(from),
    doubled: turnedTo(viewer, state.doubled),
  }
}
