import { comboThatBeats } from './combo'
import { deal, sortCards } from './deck'
import type {
  BidAction,
  Card,
  DoubleAction,
  GameRules,
  GameState,
  PlayAction,
  Seat,
} from './types'
import { DEFAULT_RULES } from './types'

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
    bid: {
      firstCaller: caller,
      calledBy: null,
      grabTurn: null,
      grabDone: [],
      passedCall: [],
      landlord: null,
    },
    trick: { lastCombo: null, lastPlayer: null, passCount: 0, lastPassSeat: null },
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
    rules: { ...DEFAULT_RULES, ...rules },
    doubleDone: [],
    doubled: [false, false, false],
  }
}

function nextSeat(s: Seat): Seat {
  return ((s + 1) % 3) as Seat
}

function removeCards(hand: Card[], played: Card[]): Card[] {
  const ids = new Set(played.map((c) => c.id))
  return hand.filter((c) => !ids.has(c.id))
}

/** Merge 底牌 into landlord hand and sort by rank (UI may re-sort by suit/groups). */
export function settleLandlord(state: GameState, landlord: Seat): GameState {
  const hands = state.hands.map((h, i) =>
    i === landlord ? sortCards([...h, ...state.kitty], 'rank') : h,
  ) as Card[][]
  const allowDouble = state.rules.allowDouble
  return {
    ...state,
    phase: allowDouble ? 'double' : 'play',
    hands,
    turn: allowDouble ? landlord : landlord,
    bid: { ...state.bid, landlord },
    trick: { lastCombo: null, lastPlayer: null, passCount: 0, lastPassSeat: null },
    doubleDone: [],
    doubled: [false, false, false],
  }
}

/** 加倍 / 不加倍 — each seat answers once; then play begins with landlord lead. */
export function applyDouble(
  state: GameState,
  seat: Seat,
  action: DoubleAction,
): GameState {
  if (state.phase !== 'double') throw new Error('Not in double phase')
  if (state.doubleDone.includes(seat)) throw new Error('Already decided double')
  const doubled = [...state.doubled] as [boolean, boolean, boolean]
  let multiplier = state.multiplier
  if (action.type === 'double') {
    doubled[seat] = true
    multiplier *= 2
  }
  const doubleDone = [...state.doubleDone, seat]
  if (doubleDone.length >= 3) {
    return {
      ...state,
      phase: 'play',
      turn: state.bid.landlord!,
      multiplier,
      doubled,
      doubleDone,
    }
  }
  // Next undecided seat clockwise
  let nxt = nextSeat(seat)
  for (let i = 0; i < 3; i++) {
    if (!doubleDone.includes(nxt)) break
    nxt = nextSeat(nxt)
  }
  return {
    ...state,
    turn: nxt,
    multiplier,
    doubled,
    doubleDone,
  }
}

export function applyBid(state: GameState, seat: Seat, action: BidAction): GameState {
  if (state.turn !== seat) throw new Error('Not your turn')
  if (state.phase === 'call') {
    if (action.type === 'call') {
      const passed = state.bid.passedCall
      let grabStart: Seat | null = null
      let cursor = nextSeat(seat)
      for (let i = 0; i < 2; i++) {
        if (!passed.includes(cursor)) {
          grabStart = cursor
          break
        }
        cursor = nextSeat(cursor)
      }
      if (grabStart === null) {
        return settleLandlord(
          {
            ...state,
            bid: {
              ...state.bid,
              calledBy: seat,
              grabDone: [],
              landlord: seat,
            },
          },
          seat,
        )
      }
      return {
        ...state,
        phase: 'grab',
        bid: {
          ...state.bid,
          calledBy: seat,
          grabTurn: grabStart,
          grabDone: [],
          landlord: seat,
        },
        turn: grabStart,
      }
    }
    if (action.type === 'pass_call') {
      const passed = [...state.bid.passedCall, seat]
      const nxt = nextSeat(seat)
      // Full circle of 不叫 → redeal
      if (nxt === state.bid.firstCaller && state.bid.calledBy === null) {
        return createGame(state.dealSeed + 1, nextSeat(state.bid.firstCaller))
      }
      return {
        ...state,
        turn: nxt,
        bid: { ...state.bid, passedCall: passed },
      }
    }
    throw new Error('Invalid call action')
  }

  if (state.phase === 'grab') {
    const calledBy = state.bid.calledBy!
    if (action.type !== 'grab' && action.type !== 'pass_grab') {
      throw new Error('Invalid grab action')
    }
    if (state.bid.passedCall.includes(seat)) throw new Error('Cannot grab after pass call')

    let multiplier = state.multiplier
    let grabCount = state.grabCount
    let landlord = state.bid.landlord!
    if (action.type === 'grab') {
      multiplier *= 2
      grabCount += 1
      landlord = seat
    }
    const grabDone = [...state.bid.grabDone, seat]
    const someoneGrabbed = landlord !== calledBy || multiplier > 1

    const nextGrabSeat = (): Seat | null => {
      let cursor = nextSeat(seat)
      for (let i = 0; i < 3; i++) {
        if (state.bid.passedCall.includes(cursor)) {
          cursor = nextSeat(cursor)
          continue
        }
        if (grabDone.includes(cursor)) {
          cursor = nextSeat(cursor)
          continue
        }
        // Caller only gets a grab-back after someone else grabbed
        if (cursor === calledBy && !someoneGrabbed) {
          cursor = nextSeat(cursor)
          continue
        }
        return cursor
      }
      return null
    }

    const nxt = nextGrabSeat()
    const base = {
      ...state,
      multiplier,
      grabCount,
      bid: { ...state.bid, landlord, calledBy, grabDone, grabTurn: nxt },
    }
    if (nxt === null) return settleLandlord(base, landlord)
    return { ...base, turn: nxt }
  }

  throw new Error('Not in bidding phase')
}

function finishDeal(state: GameState, winner: Seat): GameState {
  const landlord = state.bid.landlord!
  const landlordWon = winner === landlord
  const farmers = ([0, 1, 2] as Seat[]).filter((s) => s !== landlord)
  let spring: GameState['spring'] = 'none'
  let multiplier = state.multiplier

  if (landlordWon && farmers.every((f) => state.playedCounts[f] === 0)) {
    spring = 'spring'
    multiplier *= 2
  } else if (!landlordWon && state.landlordPlays <= 1) {
    spring = 'anti'
    multiplier *= 2
  }

  const stake = multiplier
  const scores: [number, number, number] = [0, 0, 0]
  if (landlordWon) {
    scores[landlord] = stake * 2
    for (const f of farmers) scores[f] = -stake
  } else {
    scores[landlord] = -stake * 2
    for (const f of farmers) scores[f] = stake
  }

  return {
    ...state,
    phase: 'over',
    winner,
    landlordWon,
    spring,
    multiplier,
    scores,
    turn: winner,
  }
}

export function applyPlay(state: GameState, seat: Seat, action: PlayAction): GameState {
  if (state.phase !== 'play') throw new Error('Not in play phase')
  if (state.turn !== seat) throw new Error('Not your turn')

  const landlord = state.bid.landlord!

  if (action.type === 'pass') {
    if (!state.trick.lastCombo) throw new Error('Cannot pass when leading')
    const passCount = state.trick.passCount + 1
    if (passCount >= 2) {
      // Last player leads again
      return {
        ...state,
        turn: state.trick.lastPlayer!,
        trick: { lastCombo: null, lastPlayer: null, passCount: 0, lastPassSeat: null },
      }
    }
    return {
      ...state,
      turn: nextSeat(seat),
      trick: { ...state.trick, passCount, lastPassSeat: seat },
    }
  }

  const combo = action.combo
  const beating = comboThatBeats(combo.cards, state.trick.lastCombo)
  if (!beating) throw new Error('Illegal play')
  const hand = state.hands[seat]
  if (combo.cards.some((c) => !hand.some((h) => h.id === c.id))) {
    throw new Error('Cards not in hand')
  }

  const newHand = removeCards(hand, combo.cards)
  const hands = state.hands.map((h, i) => (i === seat ? sortCards(newHand) : h)) as Card[][]
  const playedCounts = [...state.playedCounts] as [number, number, number]
  playedCounts[seat] += combo.cards.length
  const playedPile = [...state.playedPile, ...combo.cards]
  let landlordPlays = state.landlordPlays
  if (seat === landlord) landlordPlays += 1

  let multiplier = state.multiplier
  let bombsPlayed = state.bombsPlayed
  if (beating.kind === 'bomb' || beating.kind === 'rocket') {
    multiplier *= 2
    bombsPlayed += 1
  }

  if (newHand.length === 0) {
    return finishDeal(
      {
        ...state,
        hands,
        playedCounts,
        playedPile,
        landlordPlays,
        multiplier,
        bombsPlayed,
        trick: { lastCombo: beating, lastPlayer: seat, passCount: 0, lastPassSeat: null },
      },
      seat,
    )
  }

  return {
    ...state,
    hands,
    playedCounts,
    playedPile,
    landlordPlays,
    multiplier,
    bombsPlayed,
    turn: nextSeat(seat),
    trick: { lastCombo: beating, lastPlayer: seat, passCount: 0, lastPassSeat: null },
  }
}

export function isFarmer(state: GameState, seat: Seat): boolean {
  return state.bid.landlord !== null && seat !== state.bid.landlord
}
