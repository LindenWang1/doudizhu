import { ACE, BIG_JOKER, SMALL_JOKER, TWO, type ComboKind } from '../engine/types.ts'
import { LOWEST_RANK, type Counts } from './handValue.ts'

/** A play as ranks only. Suits never matter, so the computer thinks in ranks and picks cards at the end. */
export interface RankMove {
  kind: ComboKind
  weight: number
  length: number
  ranks: number[]
}

type Target = Pick<RankMove, 'kind' | 'weight' | 'length'>

interface KindSpec {
  copies: number
  minLength: number
  maxLength: number
  /** How many cards ride along per rank of the body, and how many copies of each. */
  riders: number
  riderCopies: number
}

const spec = (copies: number, minLength: number, maxLength: number, riders = 0, riderCopies = 0): KindSpec => ({
  copies,
  minLength,
  maxLength,
  riders,
  riderCopies,
})

const KINDS: Record<Exclude<ComboKind, 'rocket'>, KindSpec> = {
  single: spec(1, 1, 1),
  pair: spec(2, 1, 1),
  triple: spec(3, 1, 1),
  triple_single: spec(3, 1, 1, 1, 1),
  triple_pair: spec(3, 1, 1, 1, 2),
  straight: spec(1, 5, 12),
  pair_chain: spec(2, 3, 10),
  airplane: spec(3, 2, 6),
  airplane_singles: spec(3, 2, 5, 1, 1),
  airplane_pairs: spec(3, 2, 4, 1, 2),
  four_two_singles: spec(4, 1, 1, 2, 1),
  four_two_pairs: spec(4, 1, 1, 2, 2),
  bomb: spec(4, 1, 1),
}

const LEAD_KINDS = Object.keys(KINDS) as (keyof typeof KINDS)[]

function repeat(rank: number, copies: number): number[] {
  return new Array<number>(copies).fill(rank)
}

function bodyRanks(low: number, length: number, copies: number): number[] {
  const ranks: number[] = []
  for (let rank = low; rank < low + length; rank++) ranks.push(...repeat(rank, copies))
  return ranks
}

/** Low, loose cards ride first: splitting a pair or giving away a two or joker costs more. */
function riderCost(counts: Counts, rank: number, copies: number): number {
  return rank + (counts[rank] === copies ? 0 : 9) + (rank >= TWO ? 12 : 0)
}

/** Single wings on an airplane may match each other. Everything else that rides along has to differ in rank. */
const ridersMayMatch = (kind: KindSpec, length: number) => kind.riderCopies === 1 && length > 1

/** One entry per rank that can ride, or one per spare card where riders may match. */
function riderOptions(counts: Counts, low: number, length: number, kind: KindSpec): number[] {
  const options: number[] = []
  for (let rank = LOWEST_RANK; rank <= BIG_JOKER; rank++) {
    const inBody = rank >= low && rank < low + length
    if (inBody || counts[rank] < kind.riderCopies) continue
    options.push(...repeat(rank, ridersMayMatch(kind, length) ? counts[rank] : 1))
  }
  return options
}

/** The cheapest legal cards to attach, or null when the hand has too few. Never both jokers. */
function pickRiders(counts: Counts, low: number, length: number, kind: KindSpec): number[] | null {
  const cost = (rank: number) => riderCost(counts, rank, kind.riderCopies)
  const options = riderOptions(counts, low, length, kind).sort((a, b) => cost(a) - cost(b) || a - b)
  const wanted = kind.riders * length
  const chosen = options.filter((rank) => rank !== BIG_JOKER || counts[SMALL_JOKER] === 0).slice(0, wanted)
  return chosen.length < wanted ? null : chosen.flatMap((rank) => repeat(rank, kind.riderCopies))
}

function holdsBody(counts: Counts, low: number, length: number, copies: number): boolean {
  if (length > 1 && low + length - 1 > ACE) return false
  for (let rank = low; rank < low + length; rank++) if (counts[rank] < copies) return false
  return true
}

/** With riders, a fourth copy of a body rank left in hand is fine; it just may not ride. */
function addBodies(moves: RankMove[], counts: Counts, name: keyof typeof KINDS, length: number, above: number) {
  const kind = KINDS[name]
  for (let low = Math.max(LOWEST_RANK, above - length + 2); low + length - 1 <= BIG_JOKER; low++) {
    if (!holdsBody(counts, low, length, kind.copies)) continue
    const riders = kind.riders === 0 ? [] : pickRiders(counts, low, length, kind)
    if (!riders) continue
    const ranks = [...bodyRanks(low, length, kind.copies), ...riders]
    moves.push({ kind: name, weight: low + length - 1, length, ranks })
  }
}

function addRocket(moves: RankMove[], counts: Counts) {
  if (counts[SMALL_JOKER] === 0 || counts[BIG_JOKER] === 0) return
  moves.push({ kind: 'rocket', weight: BIG_JOKER, length: 1, ranks: [SMALL_JOKER, BIG_JOKER] })
}

export function leadMoves(counts: Counts): RankMove[] {
  const moves: RankMove[] = []
  for (const name of LEAD_KINDS) {
    const { minLength, maxLength } = KINDS[name]
    for (let length = minLength; length <= maxLength; length++) {
      const before = moves.length
      addBodies(moves, counts, name, length, 0)
      const longerIsHopeless = moves.length === before && KINDS[name].riders === 0
      if (longerIsHopeless) break
    }
  }
  addRocket(moves, counts)
  return moves
}

export function followMoves(counts: Counts, target: Target): RankMove[] {
  const moves: RankMove[] = []
  if (target.kind === 'rocket') return moves
  addBodies(moves, counts, target.kind, target.length, target.weight)
  if (target.kind !== 'bomb') addBodies(moves, counts, 'bomb', 1, 0)
  addRocket(moves, counts)
  return moves
}

export const isBombMove = (move: Target) => move.kind === 'bomb' || move.kind === 'rocket'

export function removeMove(counts: Counts, move: RankMove): Counts {
  const left = counts.slice()
  for (const rank of move.ranks) left[rank]--
  return left
}
