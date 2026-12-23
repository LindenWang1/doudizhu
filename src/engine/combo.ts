import { isChainable } from './deck'
import type { Card, Combo, ComboKind } from './types'

export function countRanks(cards: Card[]): Map<number, Card[]> {
  const m = new Map<number, Card[]>()
  for (const c of cards) {
    const list = m.get(c.rank) ?? []
    list.push(c)
    m.set(c.rank, list)
  }
  return m
}

function byRankAsc(a: number, b: number) {
  return a - b
}

function consecutive(ranks: number[]): boolean {
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] !== ranks[i - 1] + 1) return false
  }
  return true
}

function allChainable(ranks: number[]): boolean {
  return ranks.every(isChainable)
}

function make(kind: ComboKind, cards: Card[], weight: number, length = 1): Combo {
  return { kind, cards: [...cards], weight, length }
}

/** All valid readings of a card multiset (empty if illegal). */
export function identifyCombos(cards: Card[]): Combo[] {
  const n = cards.length
  if (n === 0) return []
  const byRank = countRanks(cards)
  const ranks = [...byRank.keys()].sort(byRankAsc)
  const out: Combo[] = []

  // Rocket
  if (n === 2 && byRank.has(16) && byRank.has(17)) {
    out.push(make('rocket', cards, 17))
    return out
  }

  // Bomb
  if (n === 4 && ranks.length === 1 && byRank.get(ranks[0])!.length === 4) {
    out.push(make('bomb', cards, ranks[0]))
    return out
  }

  // Single
  if (n === 1) {
    out.push(make('single', cards, cards[0].rank))
    return out
  }

  // Pair
  if (n === 2 && ranks.length === 1 && byRank.get(ranks[0])!.length === 2) {
    out.push(make('pair', cards, ranks[0]))
    return out
  }

  // Triple
  if (n === 3 && ranks.length === 1 && byRank.get(ranks[0])!.length === 3) {
    out.push(make('triple', cards, ranks[0]))
    return out
  }

  // Triple + single
  if (n === 4) {
    for (const r of ranks) {
      if (byRank.get(r)!.length === 3) {
        const kicker = ranks.find((x) => x !== r)
        if (kicker !== undefined && byRank.get(kicker)!.length === 1) {
          out.push(make('triple_single', cards, r))
        }
      }
    }
  }

  // Triple + pair
  if (n === 5) {
    for (const r of ranks) {
      if (byRank.get(r)!.length === 3) {
        const kicker = ranks.find((x) => x !== r)
        if (kicker !== undefined && byRank.get(kicker)!.length === 2) {
          out.push(make('triple_pair', cards, r))
        }
      }
    }
  }

  // Straight ≥5
  if (n >= 5 && ranks.length === n && allChainable(ranks) && consecutive(ranks)) {
    out.push(make('straight', cards, ranks[ranks.length - 1], n))
  }

  // Pair chain ≥3 pairs
  if (n >= 6 && n % 2 === 0) {
    const pairRanks = ranks.filter((r) => byRank.get(r)!.length === 2)
    if (
      pairRanks.length === n / 2 &&
      pairRanks.length >= 3 &&
      allChainable(pairRanks) &&
      consecutive(pairRanks)
    ) {
      out.push(make('pair_chain', cards, pairRanks[pairRanks.length - 1], pairRanks.length))
    }
  }

  // Airplane (± wings) and four-with-two
  collectAirplanes(cards, byRank, ranks, out)
  collectFourTwo(cards, byRank, ranks, out)

  return out
}

function collectAirplanes(
  cards: Card[],
  byRank: Map<number, Card[]>,
  _ranks: number[],
  out: Combo[],
): void {
  const n = cards.length
  const tripleOrMore = [...byRank.entries()]
    .filter(([, cs]) => cs.length >= 3)
    .map(([r]) => r)
    .filter(isChainable)
    .sort(byRankAsc)

  for (let len = 2; len <= Math.floor(n / 3); len++) {
    for (let i = 0; i + len - 1 < tripleOrMore.length; i++) {
      const slice = tripleOrMore.slice(i, i + len)
      if (!consecutive(slice)) continue

      const bodySize = len * 3
      // Bare airplane
      if (n === bodySize) {
        const ok = slice.every((r) => byRank.get(r)!.length === 3)
        if (ok) out.push(make('airplane', cards, slice[slice.length - 1], len))
        continue
      }

      // Airplane + singles (len kickers)
      if (n === bodySize + len) {
        const remaining = remainingAfterTaking(byRank, slice, 3)
        if (remaining && validSingleWings(remaining, len)) {
          out.push(make('airplane_singles', cards, slice[slice.length - 1], len))
        }
      }

      // Airplane + pairs (len pairs)
      if (n === bodySize + len * 2) {
        const remaining = remainingAfterTaking(byRank, slice, 3)
        if (remaining && validPairWings(remaining, len)) {
          out.push(make('airplane_pairs', cards, slice[slice.length - 1], len))
        }
      }
    }
  }
}

function remainingAfterTaking(
  byRank: Map<number, Card[]>,
  takeRanks: number[],
  takeCount: number,
): Map<number, number> | null {
  const rem = new Map<number, number>()
  for (const [r, cs] of byRank) rem.set(r, cs.length)
  for (const r of takeRanks) {
    const left = (rem.get(r) ?? 0) - takeCount
    if (left < 0) return null
    if (left === 0) rem.delete(r)
    else rem.set(r, left)
  }
  return rem
}

function validSingleWings(rem: Map<number, number>, need: number): boolean {
  let total = 0
  for (const [, c] of rem) total += c
  if (total !== need) return false
  // Distinct ranks preferred per kawu; allow using parts of fours as singles
  // but both jokers alone as two wings is fine; rocket as wings only when mixed into hand
  const ranks = [...rem.keys()]
  // Cannot use both jokers as the only two wings when need===2? kawu: jokers can't both be kickers because together they're rocket — that applies when the play IS only rocket. For wings attached to plane, Tencent allows various kickers. We allow jokers as single wings.
  void ranks
  return true
}

function validPairWings(rem: Map<number, number>, needPairs: number): boolean {
  let pairs = 0
  for (const [, c] of rem) {
    if (c === 2) pairs++
    else if (c === 4) pairs += 2 // four can be two pairs of same rank — usually disallowed for distinct; kawu wants distinct pair ranks
    else return false
  }
  // Require distinct pair ranks equal to need
  const distinctPairs = [...rem.entries()].filter(([, c]) => c === 2 || c === 4)
  if (distinctPairs.some(([, c]) => c === 4) && needPairs === distinctPairs.length) {
    // one four used as two same-rank pairs — reject; need distinct
    return false
  }
  return pairs === needPairs && [...rem.values()].every((c) => c === 2)
}

function collectFourTwo(
  cards: Card[],
  byRank: Map<number, Card[]>,
  ranks: number[],
  out: Combo[],
): void {
  const n = cards.length
  for (const r of ranks) {
    if (byRank.get(r)!.length !== 4) continue
    // + two singles
    if (n === 6) {
      const rem = remainingAfterTaking(byRank, [r], 4)
      if (!rem) continue
      let total = 0
      const wingRanks: number[] = []
      for (const [wr, c] of rem) {
        total += c
        for (let i = 0; i < c; i++) wingRanks.push(wr)
      }
      if (total === 2 && new Set(wingRanks).size === 2) {
        out.push(make('four_two_singles', cards, r))
      }
    }
    // + two pairs
    if (n === 8) {
      const rem = remainingAfterTaking(byRank, [r], 4)
      if (!rem) continue
      const pairRanks = [...rem.entries()]
      if (
        pairRanks.length === 2 &&
        pairRanks.every(([, c]) => c === 2) &&
        pairRanks.every(([wr]) => wr !== r)
      ) {
        out.push(make('four_two_pairs', cards, r))
      }
    }
  }
}

export function primaryCombo(cards: Card[]): Combo | null {
  const all = identifyCombos(cards)
  if (all.length === 0) return null
  // Prefer bomb/rocket, else longest/most specific
  const bomb = all.find((c) => c.kind === 'bomb' || c.kind === 'rocket')
  if (bomb) return bomb
  return all.sort((a, b) => b.length - a.length || b.cards.length - a.cards.length)[0]
}

export function canBeat(next: Combo, prev: Combo): boolean {
  if (next.kind === 'rocket') return true
  if (prev.kind === 'rocket') return false
  if (next.kind === 'bomb') {
    if (prev.kind === 'bomb') return next.weight > prev.weight
    return true
  }
  if (prev.kind === 'bomb') return false
  return next.kind === prev.kind && next.length === prev.length && next.weight > prev.weight
}

/** Pick a reading of `cards` that beats `prev`, if any. */
export function comboThatBeats(cards: Card[], prev: Combo | null): Combo | null {
  const all = identifyCombos(cards)
  if (!prev) return primaryCombo(cards)
  return all.find((c) => canBeat(c, prev)) ?? null
}

export function comboKindLabel(kind: ComboKind, lang: 'en' | 'zh'): string {
  const map: Record<ComboKind, [string, string]> = {
    single: ['Single', '单牌'],
    pair: ['Pair', '对子'],
    triple: ['Triple', '三张'],
    triple_single: ['Triple+1', '三带一'],
    triple_pair: ['Triple+pair', '三带二'],
    straight: ['Straight', '单顺'],
    pair_chain: ['Pair chain', '连对'],
    airplane: ['Airplane', '飞机'],
    airplane_singles: ['Plane+singles', '飞机带单'],
    airplane_pairs: ['Plane+pairs', '飞机带对'],
    four_two_singles: ['Four+2', '四带二'],
    four_two_pairs: ['Four+2 pairs', '四带两对'],
    bomb: ['Bomb', '炸弹'],
    rocket: ['Rocket', '火箭'],
  }
  return lang === 'zh' ? map[kind][1] : map[kind][0]
}
