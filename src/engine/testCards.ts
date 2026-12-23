import { DEFAULT_RULES, type Card, type Combo, type GameState, type Seat } from './types.ts'
import { createGame } from './game.ts'
import { primaryCombo } from './combo.ts'

/** Cards by rank for tests. Ids start at `firstId`, so two hands in one test can stay distinct. */
export function cards(ranks: number[], firstId = 0): Card[] {
  return ranks.map((rank, index) => ({ id: firstId + index, rank, suit: rank >= 16 ? 'J' : 'S' }))
}

export function combo(...ranks: number[]): Combo {
  const found = primaryCombo(cards(ranks, 500))
  if (!found) throw new Error(`Not a legal play: ${ranks.join(' ')}`)
  return found
}

interface Setup {
  hands: [number[], number[], number[]]
  landlord?: Seat
  turn?: Seat
  toBeat?: { ranks: number[]; by: Seat }
}

/** A hand in progress with exactly these cards, landlord to play unless told otherwise. */
export function midHand({ hands, landlord = 0, turn = landlord, toBeat }: Setup): GameState {
  const start = createGame(1, 0, DEFAULT_RULES)
  return {
    ...start,
    phase: 'play',
    hands: hands.map((ranks, seat) => cards(ranks, seat * 100)),
    kitty: [],
    turn,
    bid: { ...start.bid, calledBy: landlord, landlord },
    trick: { lastCombo: toBeat ? combo(...toBeat.ranks) : null, lastPlayer: toBeat?.by ?? null, passCount: 0 },
  }
}
