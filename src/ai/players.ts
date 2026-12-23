import { comboThatBeats } from '../engine/combo.ts'
import { mulberry32 } from '../engine/deck.ts'
import { applyIntent, type SeatIntent } from '../engine/intent.ts'
import type {
  BidAction,
  Card,
  Difficulty,
  DoubleAction,
  GameState,
  PlayAction,
  Seat,
} from '../engine/types.ts'
import { viewFrom, type SeatView } from '../engine/view.ts'
import { countsOf, handValue } from './handValue.ts'
import { chooseSearchedMove, landlordOutlook, positionFrom } from './lookahead.ts'
import { followMoves, isBombMove, leadMoves, type RankMove } from './moves.ts'
import { choosePolicyMove } from './policy.ts'

type Rng = () => number

interface Player {
  /** How good this hand looks for playing alone. Compared with the bars below. */
  outlook(view: SeatView, rng: Rng): number
  callBar: number
  grabBar: number
  doubleBar: number
  choose(view: SeatView, landlord: Seat, rng: Rng): RankMove | null
}

/** The same deal and the same plays always get the same answer, so a deal can be replayed fairly. */
function rngFor(view: SeatView): Rng {
  const step = view.playedPile.length * 9 + view.passCount * 3 + view.seat
  return mulberry32((view.dealSeed ^ Math.imul(step + 1, 0x9e3779b1)) >>> 0)
}

const plainValue = (view: SeatView) => handValue(countsOf(view.hand))

const EASY_SLIP = 0.3

/** A beginner: plays the lowest thing that works, breaks up good hands and forgets who the partner is. */
function chooseBeginnerMove(view: SeatView, rng: Rng): RankMove | null {
  const counts = countsOf(view.hand)
  const all = view.toBeat ? followMoves(counts, view.toBeat) : leadMoves(counts)
  const finishing = all.find((move) => move.ranks.length === view.hand.length)
  if (finishing) return finishing
  const quiet = all.filter((move) => !isBombMove(move))
  if (quiet.length === 0) return view.toBeat ? null : all[0]
  if (view.toBeat && rng() < EASY_SLIP / 2) return null
  if (rng() < EASY_SLIP) return quiet[Math.floor(rng() * quiet.length)]
  const lowest = Math.min(...quiet.map((move) => move.weight))
  const low = quiet.filter((move) => move.weight === lowest)
  return low[low.length - 1]
}

/** Measured: hands worth this much win about half the time when played alone. */
const NORMAL_CALL_BAR = -36

const HARD_BID_GUESSES = 60
const HARD_SEARCH = { plays: 6, guesses: 30 }

const PLAYERS: Record<Difficulty, Player> = {
  easy: {
    outlook: (view, rng) => plainValue(view) + (rng() - 0.5) * 24,
    callBar: -38,
    grabBar: -28,
    doubleBar: -12,
    choose: (view, _landlord, rng) => chooseBeginnerMove(view, rng),
  },
  normal: {
    outlook: plainValue,
    callBar: NORMAL_CALL_BAR,
    grabBar: NORMAL_CALL_BAR + 6,
    doubleBar: -12,
    choose: (view, landlord) => choosePolicyMove(positionFrom(view, landlord)),
  },
  hard: {
    outlook: (view, rng) => landlordOutlook(view, rng, HARD_BID_GUESSES),
    callBar: 0,
    grabBar: 0.1,
    doubleBar: 0.5,
    choose: (view, landlord, rng) => chooseSearchedMove(view, landlord, rng, HARD_SEARCH),
  },
}

export function chooseBid(view: SeatView, difficulty: Difficulty): BidAction {
  const player = PLAYERS[difficulty]
  const outlook = player.outlook(view, rngFor(view))
  if (view.phase === 'call') return { type: outlook >= player.callBar ? 'call' : 'pass_call' }
  return { type: outlook >= player.grabBar ? 'grab' : 'pass_grab' }
}

export function chooseDouble(view: SeatView, difficulty: Difficulty): DoubleAction {
  const { doubleBar } = PLAYERS[difficulty === 'hard' ? 'normal' : difficulty]
  return { type: plainValue(view) >= doubleBar ? 'double' : 'pass_double' }
}

export function cardsFor(hand: Card[], move: RankMove): Card[] {
  const left = [...hand]
  return move.ranks.map((rank) => left.splice(left.findIndex((card) => card.rank === rank), 1)[0])
}

function toPlay(view: SeatView, move: RankMove | null): PlayAction {
  if (!move) return { type: 'pass' }
  return { type: 'play', combo: comboThatBeats(cardsFor(view.hand, move), view.toBeat)! }
}

export function choosePlay(view: SeatView, difficulty: Difficulty): PlayAction {
  return toPlay(view, PLAYERS[difficulty].choose(view, view.landlord!, rngFor(view)))
}

/** What the computer does with its turn, given only what its seat can see. */
export function chooseIntent(view: SeatView, difficulty: Difficulty): SeatIntent {
  if (view.phase === 'call' || view.phase === 'grab') return { kind: 'bid', action: chooseBid(view, difficulty) }
  if (view.phase === 'double') return { kind: 'double', action: chooseDouble(view, difficulty) }
  return { kind: 'play', action: choosePlay(view, difficulty) }
}

export function playComputerTurn(state: GameState, difficulty: Difficulty): GameState {
  if (state.phase === 'over') return state
  return applyIntent(state, state.turn, chooseIntent(viewFrom(state, state.turn), difficulty))
}
