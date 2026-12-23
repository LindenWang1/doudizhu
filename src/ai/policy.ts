import type { Seat } from '../engine/types.ts'
import { handValue, ROUND_COST, type Counts } from './handValue.ts'
import { followMoves, isBombMove, leadMoves, removeMove, type RankMove } from './moves.ts'
import { sureWin } from './sureWin.ts'

/** The table as the computer reasons about it: its own ranks, and only counts for everyone else. */
export interface Position {
  seat: Seat
  landlord: Seat
  counts: Counts
  /** Every card in the other two hands, by rank. */
  unseen: Counts
  cardsLeft: number[]
  toBeat: Pick<RankMove, 'kind' | 'weight' | 'length'> | null
  lastPlayer: Seat | null
  /** How many of its own turns to plan ahead when looking for a certain win. */
  foresight: number
}

export interface ScoredMove {
  /** null means pass. */
  move: RankMove | null
  score: number
}

const FINISH = 10_000
const BOMB_RESERVE = 9
const RIGHT_BEFORE_WIN = 1

const isEnemy = (position: Position, seat: number) =>
  (seat === position.landlord) !== (position.seat === position.landlord)

const enemyCardCounts = (position: Position) => position.cardsLeft.filter((_, seat) => isEnemy(position, seat))

const fewestEnemyCards = (position: Position) => Math.min(...enemyCardCounts(position))

function partnerSeat(position: Position): number | null {
  if (position.seat === position.landlord) return null
  return 3 - position.seat - position.landlord
}

/** Playing the same number of cards an enemy has left may hand them the win. */
function exposure(move: RankMove, enemyCards: number): number {
  if (isBombMove(move) || move.ranks.length !== enemyCards || enemyCards > 2) return 0
  return (17 - move.weight) * 3
}

function helpsPartnerOut(position: Position, move: RankMove): number {
  const partner = partnerSeat(position)
  if (partner === null || position.cardsLeft[partner] !== move.ranks.length || move.ranks.length > 2) return 0
  return Math.max(0, 12 - move.weight) * 3
}

function bombCost(move: RankMove, cardsAfter: number, enemyCards: number): number {
  if (!isBombMove(move) || cardsAfter <= RIGHT_BEFORE_WIN) return 0
  return enemyCards <= 3 ? 0 : BOMB_RESERVE
}

function scoreMove(position: Position, move: RankMove, enemyCards: number): number {
  const cardsAfter = position.cardsLeft[position.seat] - move.ranks.length
  return (
    handValue(removeMove(position.counts, move)) -
    exposure(move, enemyCards) -
    bombCost(move, cardsAfter, enemyCards)
  )
}

function scoreLeads(position: Position): ScoredMove[] {
  const enemyCards = fewestEnemyCards(position)
  return leadMoves(position.counts).map((move) => ({
    move,
    score: scoreMove(position, move, enemyCards) + helpsPartnerOut(position, move),
  }))
}

const PRESSURE_BY_CARDS = [0, 30, 22, 9, 6, 4]

/** Letting an enemy keep the lead costs a turn, and much more when they are nearly out. */
function costOfPassing(position: Position): number {
  if (!isEnemy(position, position.lastPlayer!)) return -PARTNER_LEAD_WORTH
  return ROUND_COST + (PRESSURE_BY_CARDS[position.cardsLeft[position.lastPlayer!]] ?? 0)
}

const PARTNER_LEAD_WORTH = 4

/** Never step on a partner's strong play, their last few cards, or anything with a bomb. */
function leavesPartnerAlone(position: Position, move: RankMove): boolean {
  if (isEnemy(position, position.lastPlayer!)) return true
  const partnerNearlyOut = position.cardsLeft[position.lastPlayer!] <= 3
  const partnerStrong = position.toBeat!.weight >= 11 || position.toBeat!.length > 1
  return !partnerNearlyOut && !partnerStrong && !isBombMove(move) && move.weight <= 14
}

function scoreFollows(position: Position): ScoredMove[] {
  const enemyCards = fewestEnemyCards(position)
  const pass: ScoredMove = { move: null, score: handValue(position.counts) - costOfPassing(position) }
  const plays = followMoves(position.counts, position.toBeat!)
    .filter((move) => leavesPartnerAlone(position, move))
    .map((move) => ({ move, score: scoreMove(position, move, enemyCards) }))
  return [pass, ...plays]
}

/** Small enough that a certain win is worth looking for. */
const ENDGAME = 12

function certainWin(position: Position): RankMove | null {
  const { cardsLeft, seat, counts, unseen, toBeat, foresight } = position
  if (cardsLeft[seat] > ENDGAME) return null
  const plays = toBeat ? followMoves(counts, toBeat) : leadMoves(counts)
  return sureWin(plays, counts, { unseen, mostEnemyCards: Math.max(...enemyCardCounts(position)) }, foresight)
}

export function scoreMoves(position: Position): ScoredMove[] {
  const winner = certainWin(position)
  if (winner) return [{ move: winner, score: FINISH }]
  return position.toBeat ? scoreFollows(position) : scoreLeads(position)
}

/** The steady, sensible player: take a certain win, or else keep the hand in good shape and shed it in few turns. */
export function choosePolicyMove(position: Position): RankMove | null {
  let best: ScoredMove = { move: null, score: -Infinity }
  for (const option of scoreMoves(position)) if (option.score > best.score) best = option
  return best.move
}
