import { BIG_JOKER, SMALL_JOKER, TWO } from '../engine/types.ts'
import { LOWEST_RANK, type Counts } from './handValue.ts'

/** A play by rank. Suits never matter to who can win. */
export interface OpenMove {
  /** Two plays can only answer each other when these match. */
  shape: string
  weight: number
  ranks: number[]
}

/** A position where everyone can see every card. Seat 0 plays alone against seats 1 and 2. */
export interface OpenPosition {
  hands: [Counts, Counts, Counts]
  turn: number
  toBeat: OpenMove | null
  /** Who made the play to beat. */
  leader: number
}

const RANKS = Array.from({ length: BIG_JOKER - LOWEST_RANK + 1 }, (_, index) => LOWEST_RANK + index)
const repeat = (rank: number, copies: number) => new Array<number>(copies).fill(rank)
const cardsIn = (counts: Counts) => counts.reduce((sum, count) => sum + count, 0)

const BOMB = 'bomb'
const ROCKET = 'rocket'

/** Every way to choose `wanted` riders, each worth `copies` cards, leaving out the ranks that carry them. */
function riderSets(counts: Counts, body: number[], wanted: number, copies: number, mayMatch: boolean): number[][] {
  const free = RANKS.filter((rank) => !body.includes(rank) && counts[rank] >= copies)
  function choose(from: number, left: number): number[][] {
    if (left === 0) return [[]]
    return free.slice(from).flatMap((rank, offset) => {
      const most = mayMatch ? Math.min(left, Math.floor(counts[rank] / copies)) : 1
      return Array.from({ length: most }, (_, index) => index + 1).flatMap((times) =>
        choose(from + offset + 1, left - times).map((rest) => [...repeat(rank, times * copies), ...rest]),
      )
    })
  }
  return choose(0, wanted).filter((ranks) => !(ranks.includes(SMALL_JOKER) && ranks.includes(BIG_JOKER)))
}

interface Family {
  name: string
  copies: number
  minLength: number
  riders?: { each: number; copies: number }
}

const FAMILIES: Family[] = [
  { name: 'straight', copies: 1, minLength: 5 },
  { name: 'pair_chain', copies: 2, minLength: 3 },
  { name: 'airplane', copies: 3, minLength: 2 },
  { name: 'airplane_singles', copies: 3, minLength: 2, riders: { each: 1, copies: 1 } },
  { name: 'airplane_pairs', copies: 3, minLength: 2, riders: { each: 1, copies: 2 } },
]

const SETS: Family[] = [
  { name: 'single', copies: 1, minLength: 1 },
  { name: 'pair', copies: 2, minLength: 1 },
  { name: 'triple', copies: 3, minLength: 1 },
  { name: 'triple_single', copies: 3, minLength: 1, riders: { each: 1, copies: 1 } },
  { name: 'triple_pair', copies: 3, minLength: 1, riders: { each: 1, copies: 2 } },
  { name: BOMB, copies: 4, minLength: 1 },
  { name: 'four_two_singles', copies: 4, minLength: 1, riders: { each: 2, copies: 1 } },
  { name: 'four_two_pairs', copies: 4, minLength: 1, riders: { each: 2, copies: 2 } },
]

function movesOn(body: number[], { name, copies, riders }: Family, counts: Counts): OpenMove[] {
  const shape = body.length > 1 ? `${name}${body.length}` : name
  const weight = body[body.length - 1]
  const core = body.flatMap((rank) => repeat(rank, copies))
  if (!riders) return [{ shape, weight, ranks: core }]
  return riderSets(counts, body, riders.each * body.length, riders.copies, riders.copies === 1 && body.length > 1).map((extra) => ({
    shape,
    weight,
    ranks: [...core, ...extra],
  }))
}

function runMoves(family: Family, counts: Counts): OpenMove[] {
  const moves: OpenMove[] = []
  for (let low = LOWEST_RANK; low < TWO; low++) {
    const body: number[] = []
    for (let rank = low; rank < TWO && counts[rank] >= family.copies; rank++) {
      body.push(rank)
      if (body.length >= family.minLength) moves.push(...movesOn([...body], family, counts))
    }
  }
  return moves
}

const setMoves = (family: Family, counts: Counts) =>
  RANKS.filter((rank) => counts[rank] >= family.copies).flatMap((rank) => movesOn([rank], family, counts))

/** Every play a hand can lead, longest first. */
function allMoves(counts: Counts): OpenMove[] {
  const moves = [...FAMILIES.flatMap((family) => runMoves(family, counts)), ...SETS.flatMap((family) => setMoves(family, counts))]
  if (counts[SMALL_JOKER] && counts[BIG_JOKER]) moves.push({ shape: ROCKET, weight: BIG_JOKER, ranks: [SMALL_JOKER, BIG_JOKER] })
  return moves.sort((a, b) => b.ranks.length - a.ranks.length)
}

function beats(move: OpenMove, target: OpenMove): boolean {
  if (move.shape === ROCKET) return true
  if (target.shape === ROCKET) return false
  if (move.shape === BOMB && target.shape !== BOMB) return true
  return move.shape === target.shape && move.weight > target.weight
}

/** Everything the player to move may do. Null is a pass. */
export function openMoves({ hands, turn, toBeat }: OpenPosition): (OpenMove | null)[] {
  const moves = allMoves(hands[turn])
  return toBeat ? [...moves.filter((move) => beats(move, toBeat)), null] : moves
}

export function afterMove(position: OpenPosition, move: OpenMove | null): OpenPosition {
  const { hands, turn, toBeat, leader } = position
  const next = (turn + 1) % 3
  if (!move) return next === leader ? { hands, turn: next, toBeat: null, leader } : { hands, turn: next, toBeat, leader }
  const left = hands[turn].slice()
  for (const rank of move.ranks) left[rank]--
  return {
    hands: hands.map((hand, seat) => (seat === turn ? left : hand)) as OpenPosition['hands'],
    turn: next,
    toBeat: move,
    leader: turn,
  }
}

const keyOf = ({ hands, turn, toBeat, leader }: OpenPosition) =>
  `${hands.map((hand) => hand.slice(LOWEST_RANK).join('')).join('|')}|${turn}|${toBeat ? `${toBeat.shape}:${toBeat.weight}:${leader}` : ''}`

/** Remembers every position it has settled, so one solver should be kept for a whole puzzle. Gives up past `mostPositions`. */
export function createSolver(mostPositions = Infinity) {
  const settled = new Map<string, boolean>()

  /** Whether seat 0 can still win, however well the other two defend. */
  function landlordWins(position: OpenPosition): boolean {
    const key = keyOf(position)
    const known = settled.get(key)
    if (known !== undefined) return known
    const { turn, hands } = position
    const alone = turn === 0
    const size = cardsIn(hands[turn])
    const moves = openMoves(position)
    const wins = moves[0]?.ranks.length === size ? alone : settle(position, moves, alone)
    if (settled.size >= mostPositions) throw new Error('Too many positions to settle')
    settled.set(key, wins)
    return wins
  }

  function settle(position: OpenPosition, moves: (OpenMove | null)[], alone: boolean): boolean {
    const good = (move: OpenMove | null) => landlordWins(afterMove(position, move))
    return alone ? moves.some(good) : moves.every(good)
  }

  /** The landlord's plays that keep a certain win. */
  const winningMoves = (position: OpenPosition) =>
    openMoves(position).filter((move) => goesOut(position, move) || landlordWins(afterMove(position, move)))

  /** How many right answers a defence leaves the landlord, looking past the other farmer's pass. */
  function roomLeft(position: OpenPosition): number {
    return winningMoves(position.turn === 0 ? position : afterMove(position, null)).length
  }

  /** The farmers' best try: a win if there is one, otherwise whatever leaves the landlord the least room. */
  function bestDefence(position: OpenPosition): OpenMove | null {
    const moves = openMoves(position)
    const winner = moves.find((move) => goesOut(position, move) || !landlordWins(afterMove(position, move)))
    if (winner !== undefined) return winner
    const scored = moves.map((move) => ({ move, room: roomLeft(afterMove(position, move)) }))
    return scored.sort((a, b) => a.room - b.room)[0].move
  }

  return { landlordWins, winningMoves, bestDefence }
}

const goesOut = ({ hands, turn }: OpenPosition, move: OpenMove | null) => move !== null && move.ranks.length === cardsIn(hands[turn])
