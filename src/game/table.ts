import {
  applyIntent,
  createGame,
  DEFAULT_RULES,
  type Difficulty,
  type GameRules,
  type GameState,
  type Seat,
  type SeatAction,
  type SeatIntent,
} from '../engine'
import { addEntry, type HistoryEntry } from './history'
import { dailySeedFromKey } from './daily'

export const HUMAN = 0
export const DAILY_DIFFICULTY: Difficulty = 'normal'
const GUIDED_SEED = 7996

export type Scores = [number, number, number]

export interface TableEvent {
  id: number
  seat: Seat
  action: SeatAction
  /** Nobody called, so this pass brought a new deal. */
  redealt?: boolean
}

/** One hand and how it is being played. */
export interface ParkedHand {
  game: GameState
  difficulty: Difficulty
  /** The date of the shared deal being played, or null for an ordinary hand. */
  dailyKey: string | null
  /** The first hand for new players, with every turn explained. */
  guided: boolean
  /** The table before each of your turns, so a turn can be taken back. */
  undo: GameState[]
}

export interface Table extends ParkedHand {
  /** Goes up with every deal, so the screen knows to start fresh even for the same cards. */
  dealId: number
  /** An unfinished hand set aside while the other kind is played, daily or ordinary. */
  parked: ParkedHand | null
  scores: Scores
  history: HistoryEntry[]
  /** The latest thing anyone did, for sounds and reactions. */
  event: TableEvent | null
}

export type TableAction =
  | { type: 'deal'; seed?: number; difficulty: Difficulty; rules: GameRules }
  | { type: 'deal_daily'; dateKey: string }
  | { type: 'deal_guided' }
  | { type: 'resume' }
  | { type: 'act'; seat: Seat; intent: SeatIntent; at: number }
  | { type: 'take_back' }
  | { type: 'reset_scores' }
  | { type: 'clear_history' }

export function openTable(saved: Partial<Table> | null, difficulty: Difficulty): Table {
  return {
    dealId: 0,
    game: createGame(),
    difficulty,
    dailyKey: null,
    guided: false,
    undo: [],
    parked: null,
    scores: [0, 0, 0],
    history: [],
    ...saved,
    event: null,
  }
}

const isUnderway = ({ game }: ParkedHand) => game.phase !== 'over' && game.seatActions.some((action) => action !== null)

export const hasHandToResume = (table: Table) => isUnderway(table) || table.parked?.dailyKey === null

/** The daily hand you are partway through. Leaving it and coming back never gets you a second try. */
export const hasDailyUnderway = (table: Table, dateKey: string) =>
  (table.dailyKey === dateKey && isUnderway(table)) || table.parked?.dailyKey === dateKey

const handOf = ({ game, difficulty, dailyKey, guided, undo }: ParkedHand): ParkedHand => ({
  game,
  difficulty,
  dailyKey,
  guided,
  undo,
})

/** Puts a hand on the table. An unfinished hand of the other kind waits to one side. */
function sitDownTo(table: Table, hand: ParkedHand): Table {
  const otherKind = (table.dailyKey === null) !== (hand.dailyKey === null)
  const waiting = table.parked && (table.parked.dailyKey === null) !== (hand.dailyKey === null) ? table.parked : null
  return {
    ...table,
    ...hand,
    dealId: table.dealId + 1,
    parked: otherKind && isUnderway(table) ? handOf(table) : waiting,
    event: null,
  }
}

const freshHand = (game: GameState, difficulty: Difficulty): ParkedHand => ({
  game,
  difficulty,
  dailyKey: null,
  guided: false,
  undo: [],
})

function dealDaily(table: Table, dateKey: string): Table {
  if (table.dailyKey === dateKey && isUnderway(table)) return table
  if (table.parked?.dailyKey === dateKey) return sitDownTo(table, table.parked)
  const game = createGame(dailySeedFromKey(dateKey), undefined, DEFAULT_RULES)
  return sitDownTo(table, { ...freshHand(game, DAILY_DIFFICULTY), dailyKey: dateKey })
}

/** A strong hand with you to call first, so a new player gets to be the landlord. */
const dealGuided = (table: Table) =>
  sitDownTo(table, { ...freshHand(createGame(GUIDED_SEED, HUMAN, DEFAULT_RULES), 'easy'), guided: true })

const resume = (table: Table) =>
  !isUnderway(table) && table.parked?.dailyKey === null ? sitDownTo(table, table.parked) : table

function entryFor(table: Table, game: GameState, at: number): HistoryEntry {
  return {
    id: `${at}-${game.dealSeed}`,
    at,
    landlordWon: game.landlordWon!,
    spring: game.spring,
    multiplier: game.multiplier,
    humanScore: game.scores[HUMAN],
    humanWasLandlord: game.bid.landlord === HUMAN,
    difficulty: table.difficulty,
    dealSeed: game.dealSeed,
    ...(table.dailyKey ? { dailyKey: table.dailyKey } : {}),
  }
}

function act(table: Table, seat: Seat, intent: SeatIntent, at: number): Table {
  if (table.game.phase === 'over' || table.game.turn !== seat) return table
  const game = applyIntent(table.game, seat, intent)
  const next: Table = {
    ...table,
    game,
    undo: seat === HUMAN ? [...table.undo, table.game] : table.undo,
    event: { id: (table.event?.id ?? 0) + 1, seat, action: intent.action, redealt: game.dealSeed !== table.game.dealSeed },
  }
  if (game.phase !== 'over') return next
  return {
    ...next,
    undo: [],
    scores: table.scores.map((score, index) => score + game.scores[index]) as Scores,
    history: addEntry(table.history, entryFor(table, game, at)),
  }
}

export const canTakeBack = (table: Table) => table.undo.length > 0 && !table.dailyKey

export function tableReducer(table: Table, action: TableAction): Table {
  switch (action.type) {
    case 'deal':
      return sitDownTo(table, freshHand(createGame(action.seed, undefined, action.rules), action.difficulty))
    case 'deal_daily':
      return dealDaily(table, action.dateKey)
    case 'deal_guided':
      return dealGuided(table)
    case 'resume':
      return resume(table)
    case 'act':
      return act(table, action.seat, action.intent, action.at)
    case 'take_back':
      if (!canTakeBack(table)) return table
      return { ...table, game: table.undo[table.undo.length - 1], undo: table.undo.slice(0, -1), event: null }
    case 'reset_scores':
      return { ...table, scores: [0, 0, 0] }
    case 'clear_history':
      return { ...table, history: [] }
  }
}
