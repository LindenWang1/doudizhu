import type {
  BidState,
  Card,
  Combo,
  GameState,
  PlayTrick,
  Seat,
} from '../engine'

/** JSON-safe snapshot for future online sync / replay. Versioned. */
export interface WireGameState {
  v: 1
  phase: GameState['phase']
  hands: Card[][]
  kitty: Card[]
  turn: Seat
  bid: BidState
  trick: PlayTrick
  multiplier: number
  grabCount: number
  bombsPlayed: number
  playedCounts: [number, number, number]
  landlordPlays: number
  winner: Seat | null
  landlordWon: boolean | null
  spring: GameState['spring']
  scores: [number, number, number]
  dealSeed: number
  playedPile: Card[]
  rules: GameState['rules']
  doubleDone: Seat[]
  doubled: [boolean, boolean, boolean]
}

/** Fog-of-war view for a seated client (other hands = counts only). */
export interface PublicSeatView {
  seat: Seat
  cardCount: number
  role: 'landlord' | 'farmer' | 'unknown'
}

export interface PublicGameView {
  v: 1
  viewer: Seat
  phase: GameState['phase']
  turn: Seat
  bid: BidState
  trick: PlayTrick
  multiplier: number
  grabCount: number
  bombsPlayed: number
  kittyVisible: boolean
  kitty: Card[] | null
  hand: Card[]
  seats: PublicSeatView[]
  dealSeed: number
  winner: Seat | null
  landlordWon: boolean | null
  spring: GameState['spring']
  scores: [number, number, number]
}

function cloneCards(cards: Card[]): Card[] {
  return cards.map((c) => ({ ...c }))
}

function cloneCombo(combo: Combo | null): Combo | null {
  if (!combo) return null
  return {
    kind: combo.kind,
    weight: combo.weight,
    length: combo.length,
    cards: cloneCards(combo.cards),
  }
}

export function toWire(state: GameState): WireGameState {
  return {
    v: 1,
    phase: state.phase,
    hands: state.hands.map(cloneCards),
    kitty: cloneCards(state.kitty),
    turn: state.turn,
    bid: { ...state.bid, grabDone: [...state.bid.grabDone], passedCall: [...state.bid.passedCall] },
    trick: {
      lastCombo: cloneCombo(state.trick.lastCombo),
      lastPlayer: state.trick.lastPlayer,
      passCount: state.trick.passCount,
      lastPassSeat: state.trick.lastPassSeat,
    },
    multiplier: state.multiplier,
    grabCount: state.grabCount,
    bombsPlayed: state.bombsPlayed,
    playedCounts: [...state.playedCounts] as [number, number, number],
    landlordPlays: state.landlordPlays,
    winner: state.winner,
    landlordWon: state.landlordWon,
    spring: state.spring,
    scores: [...state.scores] as [number, number, number],
    dealSeed: state.dealSeed,
    playedPile: cloneCards(state.playedPile),
    rules: { ...state.rules },
    doubleDone: [...state.doubleDone],
    doubled: [...state.doubled] as [boolean, boolean, boolean],
  }
}

export function fromWire(wire: WireGameState): GameState {
  if (wire.v !== 1) throw new Error(`Unsupported wire version: ${String((wire as { v: unknown }).v)}`)
  return {
    phase: wire.phase,
    hands: wire.hands.map(cloneCards) as Card[][],
    kitty: cloneCards(wire.kitty),
    turn: wire.turn,
    bid: {
      ...wire.bid,
      grabDone: [...wire.bid.grabDone],
      passedCall: [...wire.bid.passedCall],
    },
    trick: {
      lastCombo: cloneCombo(wire.trick.lastCombo),
      lastPlayer: wire.trick.lastPlayer,
      passCount: wire.trick.passCount,
      lastPassSeat: wire.trick.lastPassSeat,
    },
    multiplier: wire.multiplier,
    grabCount: wire.grabCount,
    bombsPlayed: wire.bombsPlayed,
    playedCounts: [...wire.playedCounts] as [number, number, number],
    landlordPlays: wire.landlordPlays,
    winner: wire.winner,
    landlordWon: wire.landlordWon,
    spring: wire.spring,
    scores: [...wire.scores] as [number, number, number],
    dealSeed: wire.dealSeed,
    playedPile: cloneCards(wire.playedPile),
    rules: wire.rules ?? { allowDouble: false, mingPai: false },
    doubleDone: [...(wire.doubleDone ?? [])],
    doubled: (wire.doubled ?? [false, false, false]) as [boolean, boolean, boolean],
  }
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(toWire(state))
}

export function parseGame(json: string): GameState {
  return fromWire(JSON.parse(json) as WireGameState)
}

function seatViews(state: GameState): PublicSeatView[] {
  const landlord = state.bid.landlord
  return ([0, 1, 2] as Seat[]).map((seat) => ({
    seat,
    cardCount: state.hands[seat].length,
    role:
      landlord === null ? 'unknown' : landlord === seat ? 'landlord' : 'farmer',
  }))
}

export function publicView(state: GameState, viewer: Seat): PublicGameView {
  const kittyVisible =
    state.phase === 'play' || state.phase === 'over' || state.phase === 'double'
  return {
    v: 1,
    viewer,
    phase: state.phase,
    turn: state.turn,
    bid: { ...state.bid, grabDone: [...state.bid.grabDone], passedCall: [...state.bid.passedCall] },
    trick: {
      lastCombo: cloneCombo(state.trick.lastCombo),
      lastPlayer: state.trick.lastPlayer,
      passCount: state.trick.passCount,
      lastPassSeat: state.trick.lastPassSeat,
    },
    multiplier: state.multiplier,
    grabCount: state.grabCount,
    bombsPlayed: state.bombsPlayed,
    kittyVisible,
    kitty: kittyVisible ? cloneCards(state.kitty) : null,
    hand: cloneCards(state.hands[viewer]),
    seats: seatViews(state),
    dealSeed: state.dealSeed,
    winner: state.winner,
    landlordWon: state.landlordWon,
    spring: state.spring,
    scores: [...state.scores] as [number, number, number],
  }
}

/** Late-join / observer fog — no private hand. */
export interface SpectatorGameView {
  v: 1
  mode: 'spectator'
  phase: GameState['phase']
  turn: Seat
  bid: BidState
  trick: PlayTrick
  multiplier: number
  kittyVisible: boolean
  kitty: Card[] | null
  seats: PublicSeatView[]
  dealSeed: number
  winner: Seat | null
  landlordWon: boolean | null
  spring: GameState['spring']
  scores: [number, number, number]
}

export function spectatorView(state: GameState): SpectatorGameView {
  const kittyVisible =
    state.phase === 'play' || state.phase === 'over' || state.phase === 'double'
  return {
    v: 1,
    mode: 'spectator',
    phase: state.phase,
    turn: state.turn,
    bid: { ...state.bid, grabDone: [...state.bid.grabDone], passedCall: [...state.bid.passedCall] },
    trick: {
      lastCombo: cloneCombo(state.trick.lastCombo),
      lastPlayer: state.trick.lastPlayer,
      passCount: state.trick.passCount,
      lastPassSeat: state.trick.lastPassSeat,
    },
    multiplier: state.multiplier,
    kittyVisible,
    kitty: kittyVisible ? cloneCards(state.kitty) : null,
    seats: seatViews(state),
    dealSeed: state.dealSeed,
    winner: state.winner,
    landlordWon: state.landlordWon,
    spring: state.spring,
    scores: [...state.scores] as [number, number, number],
  }
}
