import { comboThatBeats } from '../engine/combo.ts'
import type { Card, Combo } from '../engine/types.ts'
import type { SeatView } from '../engine/view.ts'
import { countsOf, handValue } from './handValue.ts'
import { positionFrom } from './lookahead.ts'
import { followMoves, isBombMove, leadMoves, removeMove, type RankMove } from './moves.ts'
import { scoreMoves, type ScoredMove } from './policy.ts'
import { cardsFor } from './players.ts'

export interface Hints {
  /** Plays worth trying, best first, bombs last. */
  plays: Combo[]
  /** The steady player would let this one go. */
  passLooksBetter: boolean
}

const BOMBS_LAST = 1000

function rank(hand: Card[], move: RankMove): number {
  if (move.ranks.length === hand.length) return Infinity
  return handValue(removeMove(countsOf(hand), move)) - (isBombMove(move) ? BOMBS_LAST : 0)
}

function prefersPassing(view: SeatView): boolean {
  const options = scoreMoves(positionFrom(view, view.landlord!))
  const best = options.reduce((top: ScoredMove, option) => (option.score > top.score ? option : top))
  return best.move === null
}

export function hintsFor(view: SeatView): Hints {
  const counts = countsOf(view.hand)
  const moves = view.toBeat ? followMoves(counts, view.toBeat) : leadMoves(counts)
  const ranked = moves.map((move) => ({ move, score: rank(view.hand, move) })).sort((a, b) => b.score - a.score)
  return {
    plays: ranked.map(({ move }) => comboThatBeats(cardsFor(view.hand, move), view.toBeat)!),
    passLooksBetter: ranked.length > 0 && view.toBeat !== null && prefersPassing(view),
  }
}
