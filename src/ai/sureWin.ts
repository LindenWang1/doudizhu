import { SMALL_JOKER } from '../engine/types.ts'
import type { Counts } from './handValue.ts'
import { followMoves, leadMoves, removeMove, type RankMove } from './moves.ts'

export interface Hidden {
  /** Every card in someone else's hand, by rank. Who holds which doesn't matter here. */
  unseen: Counts
  /** The most cards any opponent holds, which rules out longer answers. */
  mostEnemyCards: number
}

const canBeBeaten = (move: RankMove, { unseen, mostEnemyCards }: Hidden) =>
  followMoves(unseen, move).some((answer) => answer.ranks.length <= mostEnemyCards)

/** Whether a whole hand is a single play. The shortest hands are common enough to answer without listing plays. */
function isOnePlay(counts: Counts, cards: number): boolean {
  const ranks = counts.reduce((sum, count) => sum + (count > 0 ? 1 : 0), 0)
  if (ranks === 1) return true
  if (cards < 4) return ranks === 2 && cards === 2 && counts[SMALL_JOKER] === 1 && counts[SMALL_JOKER + 1] === 1
  return leadMoves(counts).some((move) => move.ranks.length === cards)
}

function finishes(counts: Counts, cards: number, hidden: Hidden, turns: number): boolean {
  if (isOnePlay(counts, cards)) return true
  return turns > 1 && leadMoves(counts).some((move) => leadsToWin(move, counts, cards, hidden, turns))
}

/** The cheap question first: most hands can't be emptied in the turns left, whatever anyone holds. */
function leadsToWin(move: RankMove, counts: Counts, cards: number, hidden: Hidden, turns: number): boolean {
  const left = cards - move.ranks.length
  if (turns === 2) return finishes(removeMove(counts, move), left, hidden, 1) && !canBeBeaten(move, hidden)
  return !canBeBeaten(move, hidden) && finishes(removeMove(counts, move), left, hidden, turns - 1)
}

/**
 * A play that wins the hand no matter who holds what: nothing hidden beats it, nor anything that has to
 * follow it, until the cards run out. Looks `mostTurns` turns ahead. Null when there is no such play.
 */
export function sureWin(options: RankMove[], counts: Counts, hidden: Hidden, mostTurns: number): RankMove | null {
  const cards = counts.reduce((sum, count) => sum + count, 0)
  const goesOut = options.find((move) => move.ranks.length === cards)
  if (goesOut) return goesOut
  for (let turns = 2; turns <= mostTurns; turns++) {
    const winner = options.find((move) => leadsToWin(move, counts, cards, hidden, turns))
    if (winner) return winner
  }
  return null
}
