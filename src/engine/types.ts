/** Rank value: 3–14 = 3–A, 15 = 2, 16 = small joker, 17 = big joker */
export type Rank = number

export type Suit = 'S' | 'H' | 'D' | 'C' | 'J'

export interface Card {
  id: number
  rank: Rank
  suit: Suit
}

export type ComboKind =
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple_single'
  | 'triple_pair'
  | 'straight'
  | 'pair_chain'
  | 'airplane'
  | 'airplane_singles'
  | 'airplane_pairs'
  | 'four_two_singles'
  | 'four_two_pairs'
  | 'bomb'
  | 'rocket'

export interface Combo {
  kind: ComboKind
  cards: Card[]
  /** Primary compare value (main rank / highest chain rank) */
  weight: number
  /** Length of chain / number of triples in airplane; 1 for non-chains */
  length: number
}

export type Seat = 0 | 1 | 2

export type Phase = 'deal' | 'call' | 'grab' | 'double' | 'play' | 'over'

/** Opt-in rule toggles (defaults off). */
export interface GameRules {
  /** After landlord settles, optional 加倍 round before play. */
  allowDouble: boolean
  /** Landlord hand is face-up to all seats after settle. */
  mingPai: boolean
}

export const DEFAULT_RULES: GameRules = {
  allowDouble: false,
  mingPai: false,
}

export type Difficulty = 'easy' | 'normal' | 'hard'

export interface BidState {
  firstCaller: Seat
  calledBy: Seat | null
  grabTurn: Seat | null
  /** Seats that already answered grab (or skipped) */
  grabDone: Seat[]
  /** Seats that said 不叫 — cannot grab */
  passedCall: Seat[]
  landlord: Seat | null
}

export interface PlayTrick {
  lastCombo: Combo | null
  lastPlayer: Seat | null
  passCount: number
  /** Seat that most recently passed (for UI 不出); cleared on a play or new lead */
  lastPassSeat: Seat | null
}

export interface GameState {
  phase: Phase
  hands: Card[][]
  kitty: Card[]
  turn: Seat
  bid: BidState
  trick: PlayTrick
  multiplier: number
  grabCount: number
  bombsPlayed: number
  /** Cards each seat has played this deal (for spring) */
  playedCounts: [number, number, number]
  /** Number of distinct plays by landlord (for anti-spring) */
  landlordPlays: number
  winner: Seat | null
  landlordWon: boolean | null
  spring: 'none' | 'spring' | 'anti'
  scores: [number, number, number]
  dealSeed: number
  /** All cards played face-up this deal (for fair 记牌) */
  playedPile: Card[]
  rules: GameRules
  /** Seats that finished 加倍 decision */
  doubleDone: Seat[]
  /** Which seats chose 加倍 */
  doubled: [boolean, boolean, boolean]
}

export type BidAction =
  | { type: 'call' }
  | { type: 'pass_call' }
  | { type: 'grab' }
  | { type: 'pass_grab' }

export type DoubleAction = { type: 'double' } | { type: 'pass_double' }

export type PlayAction =
  | { type: 'play'; combo: Combo }
  | { type: 'pass' }
