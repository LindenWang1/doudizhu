import type { Card, GameState, Phase } from '../engine'
import type { HistoryEntry } from './history'
import type { ParkedHand, Scores, Table } from './table'

type Fields = Record<string, unknown>

const PHASES: Phase[] = ['call', 'grab', 'double', 'play', 'over']
const DECK_SIZE = 54

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isSeat = (value: unknown) => value === 0 || value === 1 || value === 2
const isCard = (value: unknown): value is Card =>
  isObject(value) && Number.isInteger(value.id) && Number.isInteger(value.rank) && typeof value.suit === 'string'
const areCards = (value: unknown): value is Card[] => Array.isArray(value) && value.every(isCard)
const isTriple = (value: unknown): value is unknown[] => Array.isArray(value) && value.length === 3
const areNumbers = (value: unknown) => isTriple(value) && value.every(Number.isFinite)

const LISTS = ['doubleDone', 'playedPile', 'kitty']
const NUMBERS = ['multiplier', 'grabCount', 'bombsPlayed', 'landlordPlays', 'dealSeed']
const PER_SEAT = ['seatActions', 'doubled', 'hands']

/** Every card has to be in exactly one place, which also catches hands from an older version of the game. */
function hasWholeDeck({ phase, hands, kitty, playedPile }: Fields): boolean {
  const kittyApart = phase === 'call' || phase === 'grab'
  const piles = [...(hands as unknown[]), playedPile, ...(kittyApart ? [kitty] : [])]
  if (!piles.every(areCards)) return false
  return new Set(piles.flat().map((card) => card.id)).size === DECK_SIZE
}

function isGame(value: unknown): value is GameState {
  if (!isObject(value) || !PHASES.includes(value.phase as Phase) || !isSeat(value.turn)) return false
  return (
    [value.bid, value.trick, value.rules].every(isObject) &&
    [value.scores, value.playedCounts].every(areNumbers) &&
    PER_SEAT.every((key) => isTriple(value[key])) &&
    LISTS.every((key) => Array.isArray(value[key])) &&
    NUMBERS.every((key) => Number.isFinite(value[key])) &&
    hasWholeDeck(value)
  )
}

const isEntry = (value: unknown): value is HistoryEntry =>
  isObject(value) && typeof value.id === 'string' && Number.isFinite(value.at) && Number.isFinite(value.humanScore)

const isLevel = (value: unknown) => value === 'easy' || value === 'normal' || value === 'hard'

function readHand(value: Fields): ParkedHand | null {
  if (!isGame(value.game) || !isLevel(value.difficulty)) return null
  return {
    game: value.game,
    difficulty: value.difficulty as ParkedHand['difficulty'],
    dailyKey: typeof value.dailyKey === 'string' ? value.dailyKey : null,
    guided: value.guided === true,
    undo: Array.isArray(value.undo) && value.undo.every(isGame) ? value.undo : [],
  }
}

/** Keeps whatever still makes sense in a saved table, so one damaged part never costs someone the rest. */
export function readTable(saved: unknown): Partial<Table> {
  if (!isObject(saved)) return {}
  return {
    ...readHand(saved),
    parked: isObject(saved.parked) ? readHand(saved.parked) : null,
    ...(areNumbers(saved.scores) ? { scores: saved.scores as Scores } : {}),
    ...(Array.isArray(saved.history) ? { history: saved.history.filter(isEntry) } : {}),
  }
}
