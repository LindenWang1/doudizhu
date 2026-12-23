import { isChainable } from './deck.ts'
import { BIG_JOKER, SMALL_JOKER, type Card, type Combo, type ComboKind } from './types.ts'

type RankCounts = Map<number, number>

interface Shape {
  cards: Card[]
  counts: RankCounts
}

export function countRanks(cards: Card[]): Map<number, Card[]> {
  const byRank = new Map<number, Card[]>()
  for (const card of cards) {
    const sameRank = byRank.get(card.rank)
    if (sameRank) sameRank.push(card)
    else byRank.set(card.rank, [card])
  }
  return byRank
}

const ascending = (a: number, b: number) => a - b

function isConsecutive(ranks: number[]): boolean {
  return ranks.every((rank, index) => index === 0 || rank === ranks[index - 1] + 1)
}

const SAME_RANK_KINDS: Record<number, ComboKind> = { 1: 'single', 2: 'pair', 3: 'triple', 4: 'bomb' }

function readSameRank({ cards, counts }: Shape): Combo[] {
  const kind = SAME_RANK_KINDS[cards.length]
  if (counts.size !== 1 || !kind) return []
  return [{ kind, cards, weight: cards[0].rank, length: 1 }]
}

const hasBothJokers = (counts: RankCounts) => counts.has(SMALL_JOKER) && counts.has(BIG_JOKER)

function readRocket({ cards, counts }: Shape): Combo[] {
  if (cards.length !== 2 || !hasBothJokers(counts)) return []
  return [{ kind: 'rocket', cards, weight: BIG_JOKER, length: 1 }]
}

const RUNS: { kind: ComboKind; copies: number; minLength: number }[] = [
  { kind: 'straight', copies: 1, minLength: 5 },
  { kind: 'pair_chain', copies: 2, minLength: 3 },
  { kind: 'airplane', copies: 3, minLength: 2 },
]

function readRun({ cards, counts }: Shape): Combo[] {
  const ranks = [...counts.keys()].sort(ascending)
  if (!ranks.every(isChainable) || !isConsecutive(ranks)) return []
  const run = RUNS.find(
    ({ copies, minLength }) =>
      ranks.length >= minLength && ranks.every((rank) => counts.get(rank) === copies),
  )
  if (!run) return []
  return [{ kind: run.kind, cards, weight: ranks[ranks.length - 1], length: ranks.length }]
}

interface CarryShape {
  kind: ComboKind
  body: number
  length: number
  kickers: 'singles' | 'pairs'
  /** Attached cards must all differ in rank. Loose cards on an airplane are the one exception. */
  distinct: boolean
}

const CARRY_SHAPES: CarryShape[] = [
  { kind: 'triple_single', body: 3, length: 1, kickers: 'singles', distinct: true },
  { kind: 'triple_pair', body: 3, length: 1, kickers: 'pairs', distinct: true },
  { kind: 'four_two_singles', body: 4, length: 1, kickers: 'singles', distinct: true },
  { kind: 'four_two_pairs', body: 4, length: 1, kickers: 'pairs', distinct: true },
]

function carryShapesFor(size: number): CarryShape[] {
  const airplanes: CarryShape[] = []
  if (size >= 8 && size % 4 === 0) {
    airplanes.push({ kind: 'airplane_singles', body: 3, length: size / 4, kickers: 'singles', distinct: false })
  }
  if (size >= 10 && size % 5 === 0) {
    airplanes.push({ kind: 'airplane_pairs', body: 3, length: size / 5, kickers: 'pairs', distinct: true })
  }
  return [...CARRY_SHAPES, ...airplanes]
}

const kickersPerBody = (shape: CarryShape) => (shape.body === 4 ? 2 : 1)

function carriedSize(shape: CarryShape): number {
  const kickerSize = shape.kickers === 'pairs' ? 2 : 1
  return shape.length * (shape.body + kickersPerBody(shape) * kickerSize)
}

function kickersFit(shape: CarryShape, kickers: RankCounts): boolean {
  if (hasBothJokers(kickers)) return false
  const copies = [...kickers.values()]
  if (shape.kickers === 'pairs') return copies.every((count) => count === 2)
  return !shape.distinct || copies.every((count) => count === 1)
}

/** The body takes every copy of its ranks, so an attached card can never repeat a body rank. */
function readCarryAt({ cards, counts }: Shape, shape: CarryShape, lowest: number): Combo | null {
  const core = Array.from({ length: shape.length }, (_, offset) => lowest + offset)
  if (!core.every((rank) => counts.get(rank) === shape.body)) return null
  if (shape.length > 1 && !core.every(isChainable)) return null
  const kickers = new Map([...counts].filter(([rank]) => !core.includes(rank)))
  if (!kickersFit(shape, kickers)) return null
  return { kind: shape.kind, cards, weight: core[core.length - 1], length: shape.length }
}

function readCarries(shape: Shape): Combo[] {
  const fitting = carryShapesFor(shape.cards.length).filter(
    (carry) => carriedSize(carry) === shape.cards.length,
  )
  return fitting.flatMap((carry) =>
    [...shape.counts.keys()]
      .map((lowest) => readCarryAt(shape, carry, lowest))
      .filter((combo) => combo !== null),
  )
}

const READERS = [readRocket, readSameRank, readRun, readCarries]

/** Every valid reading of a set of cards, the most natural one first. Empty when the play is illegal. */
export function identifyCombos(cards: Card[]): Combo[] {
  if (cards.length === 0) return []
  const counts = new Map([...countRanks(cards)].map(([rank, same]) => [rank, same.length]))
  const shape = { cards: [...cards], counts }
  return READERS.flatMap((read) => read(shape)).sort(
    (a, b) => b.length - a.length || b.weight - a.weight,
  )
}

export function primaryCombo(cards: Card[]): Combo | null {
  return identifyCombos(cards)[0] ?? null
}

export const isBomb = (combo: Combo) => combo.kind === 'bomb' || combo.kind === 'rocket'

export function canBeat(next: Combo, prev: Combo): boolean {
  if (next.kind === 'rocket') return true
  if (prev.kind === 'rocket') return false
  if (next.kind === 'bomb' && prev.kind !== 'bomb') return true
  return next.kind === prev.kind && next.length === prev.length && next.weight > prev.weight
}

/** Pick a reading of `cards` that beats `prev`, if any. */
export function comboThatBeats(cards: Card[], prev: Combo | null): Combo | null {
  if (!prev) return primaryCombo(cards)
  return identifyCombos(cards).find((combo) => canBeat(combo, prev)) ?? null
}
