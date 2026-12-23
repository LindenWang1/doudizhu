import type { OpenMove, OpenPosition } from '../ai/endgame'
import { countsOf } from '../ai/handValue'
import { comboThatBeats, createDeck, createGame, sortCards, type Card, type Combo, type Difficulty, type GameState, type Seat } from '../engine'
import { readSaved, save } from './storage'

/** Hands written as in card books: T is ten, x the small joker and X the big one. Yours comes first. */
export const ENDGAMES: Record<Difficulty, string[]> = {
  easy: [
    '33TK2 3TJ2 344J',
    '56JQQ 566Q 35JA',
    '699KA 4TQA 4TTQ',
    '37T22 578T 5882',
    '7TQQA 69TQ 99KK',
    '36KK2 5688 36AA',
    '788Kx 8TT2 678K',
    '477Q2 8QQA 789Q',
  ],
  normal: [
    '8TJJQA 899JQ 558QA',
    '3447AX 4678A 36882',
    '339QKK 389QQ 44992',
    '334JQQ 588TT 455TQ',
    '88TJQA 89JJA 899TQ',
    '577QKA 677JJ 56QKA',
    '355922 39AA2 36QAA',
    '66TJ22 7788J 46772',
  ],
  hard: [
    '3599JKx 3559A 4449A',
    '667JKAA 78TJA TJKKA',
    '355JKAA 358JX 8JKKx',
    '334KA2X 348Qx 4QAA2',
    '36889JAA 6889Q 336QA',
    '566699T 6788TT 55778K',
    '9JJJAAA 9QQ222 3449A2',
    'JQKKAAA 88TJK2 TJQK22',
  ],
}

export const ENDGAME_LEVELS = Object.keys(ENDGAMES) as Difficulty[]
export const ALL_ENDGAMES = ENDGAME_LEVELS.flatMap((level) => ENDGAMES[level])

const RANKS: Record<string, number> = { T: 10, J: 11, Q: 12, K: 13, A: 14, 2: 15, x: 16, X: 17 }

const ranksOf = (written: string) => [...written].map((letter) => RANKS[letter] ?? Number(letter))

/** The cards for each hand come out of one real deck. Everything left over has already been played. */
function dealWritten(written: string): { hands: Card[][]; played: Card[] } {
  const deck = createDeck()
  const take = (rank: number) => deck.splice(deck.findIndex((card) => card.rank === rank), 1)[0]
  const hands = written.split(' ').map((hand) => sortCards(ranksOf(hand).map(take)))
  return { hands, played: deck }
}

/** The table set up for a puzzle: you are the landlord, it's your lead and every card is face up. */
export function endgameTable(written: string): GameState {
  const start = createGame(0, 0)
  const { hands, played } = dealWritten(written)
  return {
    ...start,
    phase: 'play',
    hands,
    playedPile: played,
    kitty: played.slice(-3),
    bid: { ...start.bid, calledBy: 0, landlord: 0 },
    // Everyone has played before this point, so nobody can win by a spring.
    playedCounts: [1, 1, 1],
    landlordPlays: 2,
  }
}

const shapeOf = ({ kind, length }: Combo) => (length > 1 ? `${kind}${length}` : kind)

const asOpenMove = (combo: Combo): OpenMove => ({
  shape: shapeOf(combo),
  weight: combo.weight,
  ranks: combo.cards.map((card) => card.rank),
})

export const positionOf = ({ hands, turn, trick }: GameState): OpenPosition => ({
  hands: hands.map(countsOf) as OpenPosition['hands'],
  turn,
  toBeat: trick.lastCombo && asOpenMove(trick.lastCombo),
  leader: trick.lastPlayer ?? turn,
})

/** Real cards for a play found by rank. */
export function comboFor({ hands, trick }: GameState, seat: Seat, move: OpenMove): Combo {
  const left = [...hands[seat]]
  const cards = move.ranks.map((rank) => left.splice(left.findIndex((card) => card.rank === rank), 1)[0])
  return comboThatBeats(cards, trick.lastCombo)!
}

const SOLVED_KEY = 'ddz-endgames-v1'

export function loadSolved(): string[] {
  const saved = readSaved<unknown>(SOLVED_KEY)
  return Array.isArray(saved) ? saved.filter((entry) => ALL_ENDGAMES.includes(entry)) : []
}

export const saveSolved = (solved: string[]) => save(SOLVED_KEY, solved)
