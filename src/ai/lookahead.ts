import { createDeck, shuffle } from '../engine/deck.ts'
import type { Card, Seat } from '../engine/types.ts'
import type { SeatView } from '../engine/view.ts'
import { countsOf, type Counts } from './handValue.ts'
import { isBombMove, removeMove, type RankMove } from './moves.ts'
import { choosePolicyMove, scoreMoves, type Position, type ScoredMove } from './policy.ts'

type Rng = () => number

interface Playout {
  hands: Counts[]
  cardsLeft: number[]
  landlord: Seat
  turn: Seat
  toBeat: Position['toBeat']
  lastPlayer: Seat | null
  doublings: number
}

const MAX_DOUBLINGS = 3
const FORESIGHT = 3
/** Shorter while trying plays out, which happens thousands of times a turn. */
const PLAYOUT_FORESIGHT = 2

/** Deal the unseen cards at random in a way that fits everything this seat has been shown. */
export function guessHands(view: SeatView, landlord: Seat, rng: Rng): Counts[] {
  const played = new Set(view.playedPile.map((card) => card.id))
  const known: Card[][] = [[], [], []]
  known[view.seat] = view.hand
  if (landlord !== view.seat) {
    known[landlord] = view.landlordHand ?? (view.kitty ?? []).filter((card) => !played.has(card.id))
  }
  const placed = new Set(known.flat().map((card) => card.id))
  const unseen = shuffle(createDeck().filter((card) => !played.has(card.id) && !placed.has(card.id)), rng)
  let next = 0
  return known.map((cards, seat) => {
    const missing = view.cardsLeft[seat] - cards.length
    const hand = [...cards, ...unseen.slice(next, next + missing)]
    next += missing
    return countsOf(hand)
  })
}

const nextTurn = (seat: Seat) => ((seat + 1) % 3) as Seat

function play(table: Playout, move: RankMove | null): Playout {
  const { turn } = table
  if (!move) {
    const next = nextTurn(turn)
    const trickOver = next === table.lastPlayer
    return { ...table, turn: next, toBeat: trickOver ? null : table.toBeat }
  }
  const hands = table.hands.slice()
  const cardsLeft = table.cardsLeft.slice()
  hands[turn] = removeMove(hands[turn], move)
  cardsLeft[turn] -= move.ranks.length
  return {
    ...table,
    hands,
    cardsLeft,
    turn: nextTurn(turn),
    toBeat: move,
    lastPlayer: turn,
    doublings: table.doublings + (isBombMove(move) ? 1 : 0),
  }
}

function positionOf(table: Playout): Position {
  const { turn: seat, landlord, cardsLeft, toBeat, lastPlayer, hands } = table
  const afterNext = hands[nextTurn(nextTurn(seat))]
  const unseen = hands[nextTurn(seat)].map((count, rank) => count + afterNext[rank])
  return { seat, landlord, counts: hands[seat], unseen, cardsLeft, toBeat, lastPlayer, foresight: PLAYOUT_FORESIGHT }
}

/** Play the rest of the hand with the steady player in every seat. Positive is good for the landlord. */
function finishHand(start: Playout): number {
  let table = start
  while (!table.cardsLeft.includes(0)) table = play(table, choosePolicyMove(positionOf(table)))
  const stake = 2 ** Math.min(table.doublings, MAX_DOUBLINGS)
  return table.cardsLeft[table.landlord] === 0 ? stake : -stake
}

function unseenBy({ hand, playedPile }: SeatView): Counts {
  const seen = countsOf([...hand, ...playedPile])
  return countsOf(createDeck()).map((count, rank) => count - seen[rank])
}

export function positionFrom(view: SeatView, landlord: Seat): Position {
  const { seat, cardsLeft, toBeat, lastPlayer } = view
  return { seat, landlord, counts: countsOf(view.hand), unseen: unseenBy(view), cardsLeft, toBeat, lastPlayer, foresight: FORESIGHT }
}

export interface SearchSize {
  /** How many of the best-looking plays to try out. */
  plays: number
  /** How many guesses at the hidden hands to try each one against. */
  guesses: number
}

function shortlist(position: Position, plays: number): ScoredMove[] {
  return scoreMoves(position)
    .sort((a, b) => b.score - a.score)
    .slice(0, plays)
}

/** Try the most promising plays against many guesses at the hidden cards and keep the best on average. */
export function chooseSearchedMove(view: SeatView, landlord: Seat, rng: Rng, size: SearchSize): RankMove | null {
  const options = shortlist(positionFrom(view, landlord), size.plays)
  if (options.length === 1) return options[0].move
  const side = view.seat === landlord ? 1 : -1
  const totals = options.map(() => 0)
  for (let guess = 0; guess < size.guesses; guess++) {
    const table: Playout = {
      hands: guessHands(view, landlord, rng),
      cardsLeft: view.cardsLeft,
      landlord,
      turn: view.seat,
      toBeat: view.toBeat,
      lastPlayer: view.lastPlayer,
      doublings: 0,
    }
    options.forEach(({ move }, index) => {
      totals[index] += side * finishHand(play(table, move))
    })
  }
  return options[totals.indexOf(Math.max(...totals))].move
}

/** Average result of taking this hand as landlord with an unknown kitty. Above zero, it wins more than it loses. */
export function landlordOutlook(view: SeatView, rng: Rng, guesses: number): number {
  const held = new Set(view.hand.map((card) => card.id))
  const others = createDeck().filter((card) => !held.has(card.id))
  let total = 0
  for (let guess = 0; guess < guesses; guess++) total += finishHand(dealAround(view, shuffle(others, rng)))
  return total / guesses
}

function dealAround(view: SeatView, unseen: Card[]): Playout {
  const { seat } = view
  const hands: Counts[] = []
  hands[seat] = countsOf([...view.hand, ...unseen.slice(34)])
  hands[nextTurn(seat)] = countsOf(unseen.slice(0, 17))
  hands[nextTurn(nextTurn(seat))] = countsOf(unseen.slice(17, 34))
  const cardsLeft = [17, 17, 17]
  cardsLeft[seat] = 20
  return { hands, cardsLeft, landlord: seat, turn: seat, toBeat: null, lastPlayer: null, doublings: 0 }
}
