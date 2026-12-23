import { ACE, BIG_JOKER, SMALL_JOKER } from '../engine/types.ts'

/** How many cards of each rank a hand holds, indexed by rank (3 to 17). */
export type Counts = Int8Array

export const LOWEST_RANK = 3
export const ROUND_COST = 7

const COUNTS_SIZE = BIG_JOKER + 1
const RANK_WEIGHTS = Array.from({ length: COUNTS_SIZE }, (_, rank) => 5 ** Math.max(0, rank - LOWEST_RANK))
const CARRY_LIMIT = 6
const CARRY_SLOTS = 16
const CACHE_BITS = 19

export function countsOf(cards: { rank: number }[]): Counts {
  const counts = new Int8Array(COUNTS_SIZE)
  for (const { rank } of cards) counts[rank]++
  return counts
}

/** A fixed-size cache of solved hands. A clash overwrites the older entry, which only costs a re-solve. */
const cachedKeys = new Float64Array(1 << CACHE_BITS).fill(-1)
const cachedValues = new Float64Array(1 << CACHE_BITS)

function cacheSlot(key: number): number {
  const high = Math.imul((key / 2 ** 32) | 0, 0x85ebca6b)
  return (Math.imul(key | 0, 0x9e3779b1) ^ high) >>> (32 - CACHE_BITS)
}

/**
 * How good a hand is: each group of cards scores by strength and every turn needed to shed it costs
 * ROUND_COST. The search splits the hand into the best set of groups. Higher is better.
 */
export function handValue(counts: Counts): number {
  let key = 0
  for (let rank = LOWEST_RANK; rank < COUNTS_SIZE; rank++) key += counts[rank] * RANK_WEIGHTS[rank]
  return bestSplit(counts, key, LOWEST_RANK, 0)
}

/**
 * `carry` counts free rides: a triple earns one, a card or pair riding on it spends one. It may go
 * negative while low cards wait for a higher triple, but has to be settled by the end.
 */
function bestSplit(counts: Counts, key: number, from: number, carry: number): number {
  let rank = from
  while (rank < COUNTS_SIZE && counts[rank] === 0) rank++
  if (rank === COUNTS_SIZE) return carry < 0 ? -Infinity : 0

  const memoKey = key * CARRY_SLOTS + carry + CARRY_SLOTS / 2
  const slot = cacheSlot(memoKey)
  if (cachedKeys[slot] === memoKey) return cachedValues[slot]
  const best = Math.max(bestSet(counts, key, rank, carry), bestRun(counts, key, rank, carry))
  cachedKeys[slot] = memoKey
  cachedValues[slot] = best
  return best
}

function without(counts: Counts, key: number, rank: number, copies: number, carry: number): number {
  counts[rank] -= copies
  const rest = bestSplit(counts, key - copies * RANK_WEIGHTS[rank], rank, Math.min(carry, CARRY_LIMIT))
  counts[rank] += copies
  return rest
}

function bestSet(counts: Counts, key: number, rank: number, carry: number): number {
  const held = counts[rank]
  const strength = rank - 10 - ROUND_COST
  let best = -Infinity
  for (let copies = 1; copies <= Math.min(held, 2); copies++) {
    best = Math.max(best, strength + without(counts, key, rank, copies, carry))
    if (carry > -CARRY_LIMIT) best = Math.max(best, without(counts, key, rank, copies, carry - 1))
  }
  if (held >= 3) best = Math.max(best, strength + without(counts, key, rank, 3, carry + 1))
  if (held === 4) best = Math.max(best, bestQuad(counts, key, rank, carry))
  if (rank === SMALL_JOKER && counts[BIG_JOKER] > 0) best = Math.max(best, rocketValue(counts, key, carry))
  return best
}

function bestQuad(counts: Counts, key: number, rank: number, carry: number): number {
  const asBomb = rank - 3 + without(counts, key, rank, 4, carry)
  const withTwo = (rank - 3) / 2 - ROUND_COST + without(counts, key, rank, 4, carry + 2)
  return Math.max(asBomb, withTwo)
}

function rocketValue(counts: Counts, key: number, carry: number): number {
  counts[SMALL_JOKER]--
  const rest = without(counts, key - RANK_WEIGHTS[SMALL_JOKER], BIG_JOKER, 1, carry)
  counts[SMALL_JOKER]++
  return 20 - ROUND_COST + rest
}

const RUN_LENGTHS = [0, 5, 3, 2]

function bestRun(counts: Counts, key: number, rank: number, carry: number): number {
  let best = -Infinity
  for (let copies = 1; copies <= Math.min(counts[rank], 3); copies++) {
    best = Math.max(best, bestRunOf(counts, key, rank, copies, carry))
  }
  return best
}

function runValue(top: number, copies: number): number {
  return copies === 3 ? (top - 2) / 2 - ROUND_COST : top - 9 - ROUND_COST
}

function bestRunOf(counts: Counts, key: number, rank: number, copies: number, carry: number): number {
  let best = -Infinity
  let top = rank
  let restKey = key
  while (top <= ACE && counts[top] >= copies) {
    counts[top] -= copies
    restKey -= copies * RANK_WEIGHTS[top]
    const length = top - rank + 1
    if (length >= RUN_LENGTHS[copies]) {
      const earned = copies === 3 ? Math.min(carry + length, CARRY_LIMIT) : carry
      best = Math.max(best, runValue(top, copies) + bestSplit(counts, restKey, rank, earned))
    }
    top++
  }
  for (let taken = rank; taken < top; taken++) counts[taken] += copies
  return best
}
