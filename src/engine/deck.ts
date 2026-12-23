import type { Card, Rank, Suit } from './types'

const SUITS: Suit[] = ['S', 'H', 'D', 'C']
/** Display ranks 3..A map to values 3..14; 2 → 15 */
const FACE_RANKS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const

export function createDeck(): Card[] {
  const cards: Card[] = []
  let id = 0
  for (const suit of SUITS) {
    for (const rank of FACE_RANKS) {
      cards.push({ id: id++, rank, suit })
    }
  }
  cards.push({ id: id++, rank: 16, suit: 'J' })
  cards.push({ id: id++, rank: 17, suit: 'J' })
  return cards
}

/** Mulberry32 */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export type SortMode = 'rank' | 'suit'

const SUIT_ORDER: Record<string, number> = { C: 0, D: 1, H: 2, S: 3, J: 4 }

export function sortCards(cards: Card[], mode: SortMode = 'rank'): Card[] {
  if (mode === 'suit') {
    return [...cards].sort(
      (a, b) =>
        (SUIT_ORDER[a.suit] ?? 9) - (SUIT_ORDER[b.suit] ?? 9) ||
        a.rank - b.rank ||
        a.id - b.id,
    )
  }
  return [...cards].sort((a, b) => a.rank - b.rank || a.suit.localeCompare(b.suit) || a.id - b.id)
}

export function deal(seed?: number): {
  hands: [Card[], Card[], Card[]]
  kitty: Card[]
  seed: number
} {
  const seedUsed = seed ?? (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0
  const rng = mulberry32(seedUsed)
  const deck = shuffle(createDeck(), rng)
  const hands: [Card[], Card[], Card[]] = [
    sortCards(deck.slice(0, 17)),
    sortCards(deck.slice(17, 34)),
    sortCards(deck.slice(34, 51)),
  ]
  const kitty = sortCards(deck.slice(51, 54))
  return { hands, kitty, seed: seedUsed }
}

export function rankLabel(rank: Rank, lang: 'en' | 'zh' = 'en'): string {
  if (rank === 16) return lang === 'zh' ? '小王' : 'SJ'
  if (rank === 17) return lang === 'zh' ? '大王' : 'BJ'
  if (rank === 15) return '2'
  if (rank === 14) return 'A'
  if (rank === 13) return 'K'
  if (rank === 12) return 'Q'
  if (rank === 11) return 'J'
  return String(rank)
}

export function isChainable(rank: Rank): boolean {
  return rank >= 3 && rank <= 14
}
