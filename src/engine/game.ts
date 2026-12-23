import { comboThatBeats, isBomb } from './combo.ts'
import { deal, sortCards } from './deck.ts'
import {
  DEFAULT_RULES,
  SEATS,
  type BidAction,
  type BidState,
  type Card,
  type Combo,
  type DoubleAction,
  type GameRules,
  type GameState,
  type PlayAction,
  type PlayTrick,
  type Seat,
  type SeatAction,
} from './types.ts'

type SeatActions = GameState['seatActions']

const EMPTY_TRICK: PlayTrick = { lastCombo: null, lastPlayer: null, passCount: 0 }
const NO_ACTIONS: SeatActions = [null, null, null]

export function createGame(
  seed?: number,
  firstCaller?: Seat,
  rules: GameRules = DEFAULT_RULES,
): GameState {
  const { hands, kitty, seed: dealSeed } = deal(seed)
  const caller = firstCaller ?? ((dealSeed % 3) as Seat)
  return {
    phase: 'call',
    hands,
    kitty,
    turn: caller,
    bid: { firstCaller: caller, calledBy: null, grabDone: [], passedCall: [], landlord: null },
    trick: EMPTY_TRICK,
    seatActions: NO_ACTIONS,
    multiplier: 1,
    grabCount: 0,
    bombsPlayed: 0,
    playedCounts: [0, 0, 0],
    landlordPlays: 0,
    winner: null,
    landlordWon: null,
    spring: 'none',
    scores: [0, 0, 0],
    dealSeed,
    playedPile: [],
    rules: { ...rules },
    doubleDone: [],
    doubled: [false, false, false],
  }
}

export function nextSeat(seat: Seat): Seat {
  return ((seat + 1) % 3) as Seat
}

/** The two seats after `seat`, in turn order, then `seat` itself. */
const seatsAfter = (seat: Seat): Seat[] => [nextSeat(seat), nextSeat(nextSeat(seat)), seat]

function withAction(actions: SeatActions, seat: Seat, action: SeatAction): SeatActions {
  return actions.map((current, index) => (index === seat ? action : current)) as SeatActions
}

function replaceAt<T>(values: [T, T, T], seat: Seat, value: T): [T, T, T] {
  return values.map((current, index) => (index === seat ? value : current)) as [T, T, T]
}

function assertTurn(state: GameState, seat: Seat): void {
  if (state.turn !== seat) throw new Error('Not your turn')
}

/** Merge the kitty (底牌) into the landlord's hand, then open doubling or play. */
export function settleLandlord(state: GameState, landlord: Seat): GameState {
  const hands = state.hands.map((hand, seat) =>
    seat === landlord ? sortCards([...hand, ...state.kitty]) : hand,
  )
  return {
    ...state,
    phase: state.rules.allowDouble ? 'double' : 'play',
    hands,
    turn: landlord,
    bid: { ...state.bid, landlord },
    trick: EMPTY_TRICK,
  }
}

export function applyBid(state: GameState, seat: Seat, action: BidAction): GameState {
  assertTurn(state, seat)
  if (state.phase === 'call') return applyCall(state, seat, action)
  if (state.phase === 'grab') return applyGrab(state, seat, action)
  throw new Error('Not in bidding phase')
}

function applyCall(state: GameState, seat: Seat, action: BidAction): GameState {
  if (action.type !== 'call' && action.type !== 'pass_call') throw new Error('Invalid call action')
  const seatActions = withAction(state.seatActions, seat, action)
  if (action.type === 'pass_call') return passCall({ ...state, seatActions }, seat)

  const bid: BidState = { ...state.bid, calledBy: seat, landlord: seat }
  const grabber = nextGrabber(bid, seat)
  const called = { ...state, seatActions, bid }
  if (grabber === null) return settleLandlord(called, seat)
  return { ...called, phase: 'grab', turn: grabber }
}

function passCall(state: GameState, seat: Seat): GameState {
  const next = nextSeat(seat)
  const everyonePassed = next === state.bid.firstCaller
  if (everyonePassed) return createGame((state.dealSeed + 1) >>> 0, nextSeat(next), state.rules)
  return { ...state, turn: next, bid: { ...state.bid, passedCall: [...state.bid.passedCall, seat] } }
}

/** Who may answer next. The caller only gets a say once someone has grabbed from them. */
function nextGrabber(bid: BidState, seat: Seat): Seat | null {
  const landlordTaken = bid.landlord !== bid.calledBy
  const canAnswer = (candidate: Seat) =>
    !bid.passedCall.includes(candidate) &&
    !bid.grabDone.includes(candidate) &&
    (candidate !== bid.calledBy || landlordTaken)
  return seatsAfter(seat).find(canAnswer) ?? null
}

function applyGrab(state: GameState, seat: Seat, action: BidAction): GameState {
  if (action.type !== 'grab' && action.type !== 'pass_grab') throw new Error('Invalid grab action')
  const grabbed = action.type === 'grab'
  const bid: BidState = {
    ...state.bid,
    landlord: grabbed ? seat : state.bid.landlord,
    grabDone: [...state.bid.grabDone, seat],
  }
  const answered: GameState = {
    ...state,
    bid,
    seatActions: withAction(state.seatActions, seat, action),
    multiplier: grabbed ? state.multiplier * 2 : state.multiplier,
    grabCount: grabbed ? state.grabCount + 1 : state.grabCount,
  }
  const grabber = nextGrabber(bid, seat)
  if (grabber === null) return settleLandlord(answered, bid.landlord!)
  return { ...answered, turn: grabber }
}

/** 加倍 / 不加倍: each seat answers once, starting with the landlord, who then leads. */
export function applyDouble(state: GameState, seat: Seat, action: DoubleAction): GameState {
  if (state.phase !== 'double') throw new Error('Not in double phase')
  assertTurn(state, seat)
  const doubles = action.type === 'double'
  const doubleDone = [...state.doubleDone, seat]
  const everyoneAnswered = doubleDone.length === SEATS.length
  return {
    ...state,
    phase: everyoneAnswered ? 'play' : 'double',
    turn: nextSeat(seat),
    seatActions: withAction(state.seatActions, seat, action),
    multiplier: doubles ? state.multiplier * 2 : state.multiplier,
    doubled: replaceAt(state.doubled, seat, doubles),
    doubleDone,
  }
}

export function applyPlay(state: GameState, seat: Seat, action: PlayAction): GameState {
  if (state.phase !== 'play') throw new Error('Not in play phase')
  assertTurn(state, seat)
  return action.type === 'pass' ? applyPass(state, seat) : applyCards(state, seat, action.combo.cards)
}

function applyPass(state: GameState, seat: Seat): GameState {
  if (!state.trick.lastCombo) throw new Error('Cannot pass when leading')
  const seatActions = withAction(state.seatActions, seat, { type: 'pass' })
  const passCount = state.trick.passCount + 1
  if (passCount === 2) {
    return { ...state, seatActions, turn: state.trick.lastPlayer!, trick: EMPTY_TRICK }
  }
  return { ...state, seatActions, turn: nextSeat(seat), trick: { ...state.trick, passCount } }
}

function takeFromHand(hand: Card[], cards: Card[]): Card[] {
  const ids = new Set(cards.map((card) => card.id))
  const left = hand.filter((card) => !ids.has(card.id))
  if (left.length !== hand.length - cards.length) throw new Error('Cards not in hand')
  return left
}

function applyCards(state: GameState, seat: Seat, cards: Card[]): GameState {
  const combo = comboThatBeats(cards, state.trick.lastCombo)
  if (!combo) throw new Error('Illegal play')
  const left = takeFromHand(state.hands[seat], cards)
  const leading = !state.trick.lastCombo
  const played = recordPlay(state, seat, combo)
  const next: GameState = {
    ...played,
    hands: state.hands.map((hand, index) => (index === seat ? left : hand)),
    seatActions: withAction(leading ? NO_ACTIONS : state.seatActions, seat, { type: 'play', combo }),
    trick: { lastCombo: combo, lastPlayer: seat, passCount: 0 },
  }
  return left.length === 0 ? finishDeal(next, seat) : { ...next, turn: nextSeat(seat) }
}

function recordPlay(state: GameState, seat: Seat, combo: Combo): GameState {
  const bomb = isBomb(combo)
  return {
    ...state,
    playedCounts: replaceAt(state.playedCounts, seat, state.playedCounts[seat] + combo.cards.length),
    playedPile: [...state.playedPile, ...combo.cards],
    landlordPlays: state.landlordPlays + (seat === state.bid.landlord ? 1 : 0),
    multiplier: bomb ? state.multiplier * 2 : state.multiplier,
    bombsPlayed: state.bombsPlayed + (bomb ? 1 : 0),
  }
}

function springFor(state: GameState, landlordWon: boolean): GameState['spring'] {
  if (!landlordWon) return state.landlordPlays <= 1 ? 'anti' : 'none'
  const farmersPlayed = SEATS.some((seat) => seat !== state.bid.landlord && state.playedCounts[seat] > 0)
  return farmersPlayed ? 'none' : 'spring'
}

function finishDeal(state: GameState, winner: Seat): GameState {
  const { landlord } = state.bid
  const landlordWon = winner === landlord
  const spring = springFor(state, landlordWon)
  const multiplier = spring === 'none' ? state.multiplier : state.multiplier * 2
  const farmerPoints = landlordWon ? -multiplier : multiplier
  return {
    ...state,
    phase: 'over',
    winner,
    turn: winner,
    landlordWon,
    spring,
    multiplier,
    scores: SEATS.map((seat) => (seat === landlord ? -2 * farmerPoints : farmerPoints)) as GameState['scores'],
  }
}

export function isFarmer(state: GameState, seat: Seat): boolean {
  return state.bid.landlord !== null && seat !== state.bid.landlord
}

/** The other farmer, or null for the landlord and before one is chosen. */
export function partnerOf(state: GameState, seat: Seat): Seat | null {
  if (!isFarmer(state, seat)) return null
  return SEATS.find((other) => other !== seat && other !== state.bid.landlord) ?? null
}
