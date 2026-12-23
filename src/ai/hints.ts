import { comboThatBeats } from '../engine/combo.ts'
import type { Combo } from '../engine/types.ts'
import type { SeatView } from '../engine/view.ts'
import { countsOf, handValue, type Counts } from './handValue.ts'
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

const handAfter = (counts: Counts, move: RankMove) =>
  handValue(removeMove(counts, move)) - (isBombMove(move) ? BOMBS_LAST : 0)

const byScore = (a: ScoredMove, b: ScoredMove) => b.score - a.score

export function hintsFor(view: SeatView): Hints {
  const counts = countsOf(view.hand)
  const options = scoreMoves(positionFrom(view, view.landlord!)).sort(byScore)
  const best = options[0].move
  const moves = view.toBeat ? followMoves(counts, view.toBeat) : leadMoves(counts)
  const isOnlyAnswer = (move: RankMove) => options.length === 1 && move.ranks.join() === best?.ranks.join()
  const ranked = moves.map((move) => ({ move, score: isOnlyAnswer(move) ? Infinity : handAfter(counts, move) })).sort(byScore)
  return {
    plays: ranked.map(({ move }) => comboThatBeats(cardsFor(view.hand, move), view.toBeat)!),
    passLooksBetter: ranked.length > 0 && best === null,
  }
}
