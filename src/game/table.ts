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

export const HUMAN: Seat = 0
export const DAILY_DIFFICULTY: Difficulty = 'normal'

export type Scores = [number, number, number]

export interface TableEvent {
  id: number
  seat: Seat
  action: SeatAction
}

export interface Table {
  /** Goes up with every deal, so the screen knows to start fresh even for the same cards. */
  dealId: number
  game: GameState
  difficulty: Difficulty
  /** The date of the shared deal being played, or null for an ordinary hand. */
  dailyKey: string | null
  /** The table before each of your turns, so a turn can be taken back. */
  undo: GameState[]
  scores: Scores
  history: HistoryEntry[]
  /** The latest thing anyone did, for sounds and reactions. */
  event: TableEvent | null
}

export type TableAction =
  | { type: 'deal'; seed?: number; difficulty: Difficulty; rules: GameRules }
  | { type: 'deal_daily'; dateKey: string }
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
    undo: [],
    scores: [0, 0, 0],
    history: [],
    ...saved,
    event: null,
  }
}

export const hasHandToResume = ({ game }: Table) =>
  game.phase !== 'over' && game.seatActions.some((action) => action !== null)

function dealDaily(table: Table, dateKey: string): Table {
  const game = createGame(dailySeedFromKey(dateKey), undefined, DEFAULT_RULES)
  return { ...table, dealId: table.dealId + 1, game, difficulty: DAILY_DIFFICULTY, dailyKey: dateKey, undo: [], event: null }
}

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
    event: { id: (table.event?.id ?? 0) + 1, seat, action: intent.action },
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
    case 'deal': {
      const game = createGame(action.seed, undefined, action.rules)
      return { ...table, dealId: table.dealId + 1, game, difficulty: action.difficulty, dailyKey: null, undo: [], event: null }
    }
    case 'deal_daily':
      return dealDaily(table, action.dateKey)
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
