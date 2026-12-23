import { canBeat, countRanks, identifyCombos, primaryCombo } from './combo.ts'
import { isChainable } from './deck.ts'
import type { Card, Combo } from './types.ts'

type ByRank = Map<number, Card[]>

function combinations<T>(items: T[], size: number): T[][] {
  if (size === 0) return [[]]
  return items.flatMap((item, index) =>
    combinations(items.slice(index + 1), size - 1).map((rest) => [item, ...rest]),
  )
}

const ranksHolding = (byRank: ByRank, copies: number) =>
  [...byRank.keys()].filter((rank) => byRank.get(rank)!.length >= copies).sort((a, b) => a - b)

const take = (byRank: ByRank, rank: number, copies: number) => byRank.get(rank)!.slice(0, copies)

function sameRankSets(byRank: ByRank): Card[][] {
  return [...byRank.values()].flatMap((cards) => cards.map((_, index) => cards.slice(0, index + 1)))
}

/** Every stretch of consecutive ranks, `minLength` or longer, holding `copies` of each. */
function runsOf(byRank: ByRank, copies: number, minLength: number): number[][] {
  const ranks = ranksHolding(byRank, copies).filter(isChainable)
  const runs: number[][] = []
  for (let start = 0; start < ranks.length; start++) {
    for (let end = start; end < ranks.length && ranks[end] - ranks[start] === end - start; end++) {
      if (end - start + 1 >= minLength) runs.push(ranks.slice(start, end + 1))
    }
  }
  return runs
}

const runCards = (byRank: ByRank, copies: number, minLength: number) =>
  runsOf(byRank, copies, minLength).map((run) => run.flatMap((rank) => take(byRank, rank, copies)))

/**
 * Attachable cards, one entry per physical card slot of a rank. Suits never matter, so a rank with three
 * spare cards offers its first, second and third copy instead of every way to pick them.
 */
function looseKickers(byRank: ByRank, core: number[], count: number): Card[][] {
  const spare = [...byRank].filter(([rank]) => !core.includes(rank)).flatMap(([, cards]) => cards)
  const seen = new Set<string>()
  return combinations(spare, count).filter((cards) => {
    const key = cards.map((card) => card.rank).join()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function pairKickers(byRank: ByRank, core: number[], count: number): Card[][] {
  const pairs = ranksHolding(byRank, 2)
    .filter((rank) => !core.includes(rank))
    .map((rank) => take(byRank, rank, 2))
  return combinations(pairs, count).map((chosen) => chosen.flat())
}

function withKickers(byRank: ByRank, core: number[], copies: number, count: number): Card[][] {
  const body = core.flatMap((rank) => take(byRank, rank, copies))
  const kickers = [...looseKickers(byRank, core, count), ...pairKickers(byRank, core, count)]
  return kickers.map((cards) => [...body, ...cards])
}

function carriedSets(byRank: ByRank): Card[][] {
  const triples = ranksHolding(byRank, 3).flatMap((rank) => withKickers(byRank, [rank], 3, 1))
  const airplanes = runsOf(byRank, 3, 2).flatMap((run) => withKickers(byRank, run, 3, run.length))
  const quads = ranksHolding(byRank, 4).flatMap((rank) => withKickers(byRank, [rank], 4, 2))
  return [...triples, ...airplanes, ...quads]
}

function rocket(hand: Card[]): Card[][] {
  const jokers = hand.filter((card) => card.suit === 'J')
  return jokers.length === 2 ? [jokers] : []
}

/** Every legal lead from a hand, one per distinct set of ranks. */
export function generateLeads(hand: Card[]): Combo[] {
  const byRank = countRanks(hand)
  const sets = [
    ...sameRankSets(byRank),
    ...rocket(hand),
    ...runCards(byRank, 1, 5),
    ...runCards(byRank, 2, 3),
    ...runCards(byRank, 3, 2),
    ...carriedSets(byRank),
  ]
  return sets.flatMap(identifyCombos)
}

export function legalMoves(hand: Card[], prev: Combo | null): Combo[] {
  const leads = generateLeads(hand)
  return prev ? leads.filter((combo) => canBeat(combo, prev)) : leads
}

export type SelectionProblem = 'empty' | 'not_a_shape' | 'wrong_shape' | 'too_low'

/** What stops the selected cards from being played, or null when they can be. */
export function selectionProblem(selected: Card[], prev: Combo | null): SelectionProblem | null {
  if (selected.length === 0) return 'empty'
  const natural = primaryCombo(selected)
  if (!natural) return 'not_a_shape'
  if (!prev || identifyCombos(selected).some((combo) => canBeat(combo, prev))) return null
  const comparable = natural.kind === prev.kind && natural.length === prev.length
  return comparable || prev.kind === 'rocket' || natural.kind === 'bomb' ? 'too_low' : 'wrong_shape'
}
