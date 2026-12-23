/** Rank value: 3–14 = 3–A, 15 = 2, 16 = small joker, 17 = big joker */
export type Rank = number

export const ACE = 14
export const TWO = 15
export const SMALL_JOKER = 16
export const BIG_JOKER = 17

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
export const SEATS: Seat[] = [0, 1, 2]

export type Phase = 'call' | 'grab' | 'double' | 'play' | 'over'

/** Opt-in rule toggles (defaults off). */
export interface GameRules {
  /** After the landlord settles, each seat may double (加倍) before play. */
  allowDouble: boolean
  /** The landlord's hand is face up to all seats once settled (明牌). */
  mingPai: boolean
}

export const DEFAULT_RULES: GameRules = { allowDouble: false, mingPai: false }

export type Difficulty = 'easy' | 'normal' | 'hard'

export interface BidState {
  firstCaller: Seat
  calledBy: Seat | null
  /** Seats that already answered grab */
  grabDone: Seat[]
  /** Seats that said 不叫 and so cannot grab */
  passedCall: Seat[]
  landlord: Seat | null
}

export interface PlayTrick {
  lastCombo: Combo | null
  lastPlayer: Seat | null
  passCount: number
}

/** The last thing a seat did, for showing in front of that seat. */
export type SeatAction = BidAction | DoubleAction | PlayAction

export interface GameState {
  phase: Phase
  hands: Card[][]
  kitty: Card[]
  turn: Seat
  bid: BidState
  trick: PlayTrick
  seatActions: [SeatAction | null, SeatAction | null, SeatAction | null]
  multiplier: number
  grabCount: number
  bombsPlayed: number
  /** Cards each seat has played this deal (for spring) */
  playedCounts: [number, number, number]
  /** Number of plays by the landlord (for anti-spring) */
  landlordPlays: number
  winner: Seat | null
  landlordWon: boolean | null
  spring: 'none' | 'spring' | 'anti'
  scores: [number, number, number]
  dealSeed: number
  /** Every card played face up this deal */
  playedPile: Card[]
  rules: GameRules
  /** Seats that finished the 加倍 decision */
  doubleDone: Seat[]
  doubled: [boolean, boolean, boolean]
}

export type BidAction =
  | { type: 'call' }
  | { type: 'pass_call' }
  | { type: 'grab' }
  | { type: 'pass_grab' }

export type DoubleAction = { type: 'double' } | { type: 'pass_double' }

export type PlayAction = { type: 'play'; combo: Combo } | { type: 'pass' }
