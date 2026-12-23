import { canBeat, identifyCombos, primaryCombo } from './combo'
import { isChainable } from './deck'
import type { Card, Combo } from './types'

function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]]
  if (k > arr.length) return []
  const res: T[][] = []
  const go = (start: number, path: T[]) => {
    if (path.length === k) {
      res.push([...path])
      return
    }
    for (let i = start; i < arr.length; i++) {
      path.push(arr[i])
      go(i + 1, path)
      path.pop()
    }
  }
  go(0, [])
  return res
}

function groupByRank(hand: Card[]): Map<number, Card[]> {
  const m = new Map<number, Card[]>()
  for (const c of hand) {
    const list = m.get(c.rank) ?? []
    list.push(c)
    m.set(c.rank, list)
  }
  return m
}

function dedupeCombos(combos: Combo[]): Combo[] {
  const seen = new Set<string>()
  const out: Combo[] = []
  for (const c of combos) {
    const key = `${c.kind}:${c.weight}:${c.length}:${c.cards
      .map((x) => x.id)
      .sort((a, b) => a - b)
      .join(',')}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(c)
  }
  return out
}

/** Generate all legal leads from a hand. */
export function generateLeads(hand: Card[]): Combo[] {
  const byRank = groupByRank(hand)
  const ranks = [...byRank.keys()].sort((a, b) => a - b)
  const found: Combo[] = []

  const pushIf = (cards: Card[]) => {
    for (const c of identifyCombos(cards)) found.push(c)
  }

  // Singles, pairs, triples, bombs
  for (const r of ranks) {
    const cs = byRank.get(r)!
    for (let k = 1; k <= Math.min(4, cs.length); k++) {
      pushIf(cs.slice(0, k))
    }
  }

  // Rocket
  if (byRank.has(16) && byRank.has(17)) {
    pushIf([byRank.get(16)![0], byRank.get(17)![0]])
  }

  // Straights
  const chainRanks = ranks.filter(isChainable)
  for (let len = 5; len <= chainRanks.length; len++) {
    for (let i = 0; i + len - 1 < chainRanks.length; i++) {
      const slice = chainRanks.slice(i, i + len)
      if (slice[slice.length - 1] - slice[0] !== len - 1) continue
      if (!slice.every((r) => (byRank.get(r)?.length ?? 0) >= 1)) continue
      pushIf(slice.map((r) => byRank.get(r)![0]))
    }
  }

  // Pair chains
  for (let len = 3; len <= chainRanks.length; len++) {
    for (let i = 0; i + len - 1 < chainRanks.length; i++) {
      const slice = chainRanks.slice(i, i + len)
      if (slice[slice.length - 1] - slice[0] !== len - 1) continue
      if (!slice.every((r) => (byRank.get(r)?.length ?? 0) >= 2)) continue
      pushIf(slice.flatMap((r) => byRank.get(r)!.slice(0, 2)))
    }
  }

  // Airplanes ± wings
  for (let len = 2; len <= 6; len++) {
    for (let i = 0; i + len - 1 < chainRanks.length; i++) {
      const slice = chainRanks.slice(i, i + len)
      if (slice[slice.length - 1] - slice[0] !== len - 1) continue
      if (!slice.every((r) => (byRank.get(r)?.length ?? 0) >= 3)) continue
      const body = slice.flatMap((r) => byRank.get(r)!.slice(0, 3))
      pushIf(body)

      const rest = hand.filter((c) => !body.includes(c))
      // singles wings
      for (const wings of combinations(rest, len)) {
        pushIf([...body, ...wings])
      }
      // pair wings
      const pairSources = [...groupByRank(rest).entries()].filter(([, cs]) => cs.length >= 2)
      if (pairSources.length >= len) {
        for (const chosen of combinations(pairSources, len)) {
          const wings = chosen.flatMap(([, cs]) => cs.slice(0, 2))
          pushIf([...body, ...wings])
        }
      }
    }
  }

  // Triple + kicker
  for (const r of ranks) {
    const trip = byRank.get(r)!
    if (trip.length < 3) continue
    const body = trip.slice(0, 3)
    const rest = hand.filter((c) => !body.includes(c))
    for (const k of rest) pushIf([...body, k])
    for (const [, cs] of groupByRank(rest)) {
      if (cs.length >= 2) pushIf([...body, ...cs.slice(0, 2)])
    }
  }

  // Four + two
  for (const r of ranks) {
    const quad = byRank.get(r)!
    if (quad.length < 4) continue
    const body = quad.slice(0, 4)
    const rest = hand.filter((c) => !body.includes(c))
    for (const pair of combinations(rest, 2)) {
      if (pair[0].rank !== pair[1].rank) pushIf([...body, ...pair])
    }
    const pairSrc = [...groupByRank(rest).entries()].filter(([, cs]) => cs.length >= 2)
    for (const chosen of combinations(pairSrc, 2)) {
      pushIf([...body, ...chosen.flatMap(([, cs]) => cs.slice(0, 2))])
    }
  }

  return dedupeCombos(found)
}

export function generateBeats(hand: Card[], prev: Combo): Combo[] {
  return generateLeads(hand).filter((c) => canBeat(c, prev))
}

export function legalMoves(hand: Card[], prev: Combo | null): Combo[] {
  if (!prev) return generateLeads(hand)
  return generateBeats(hand, prev)
}

export function selectionError(
  selected: Card[],
  prev: Combo | null,
  lang: 'en' | 'zh',
): string | null {
  if (selected.length === 0) {
    return lang === 'zh' ? '请选择要出的牌' : 'Select cards to play'
  }
  const readings = identifyCombos(selected)
  if (readings.length === 0) {
    return lang === 'zh' ? '不是合法牌型' : 'Not a legal combination'
  }
  if (!prev) return null
  if (readings.some((c) => canBeat(c, prev))) return null
  const sample = primaryCombo(selected)
  if (sample && sample.kind !== prev.kind && sample.kind !== 'bomb' && sample.kind !== 'rocket') {
    return lang === 'zh' ? '牌型或张数须与上家相同' : 'Must match type and length'
  }
  return lang === 'zh' ? '必须比上家更大' : 'Must beat the previous play'
}
