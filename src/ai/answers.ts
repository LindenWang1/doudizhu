import type { Combo, Difficulty, GameState, Seat, SeatIntent, SeatView } from '../engine'
import { comboFor, positionOf } from '../game/endgames'
import { createSolver } from './endgame'
import { chooseIntent } from './players'

export interface EndgameAnswer {
  /** What the farmer to move should do, or the play that wins for you. Null is a pass. */
  play: Combo | null
  /** Whether you can still win from here. */
  winnable: boolean
}

export type ThinkRequest =
  | { id: number; kind: 'turn'; view: SeatView; difficulty: Difficulty }
  | { id: number; kind: 'endgame'; puzzle: string; game: GameState }

export type ThinkReply = { id: number; answer: SeatIntent | EndgameAnswer }

let solving: { puzzle: string; solver: ReturnType<typeof createSolver> } | null = null

/** One puzzle keeps one solver, so everything worked out on the first turn is ready for the rest. */
function solverFor(puzzle: string) {
  if (solving?.puzzle !== puzzle) solving = { puzzle, solver: createSolver() }
  return solving.solver
}

export function answerEndgame(puzzle: string, game: GameState): EndgameAnswer {
  const solver = solverFor(puzzle)
  const position = positionOf(game)
  const yours = game.turn === 0
  const winnable = solver.landlordWins(position)
  const move = yours ? (solver.winningMoves(position)[0] ?? null) : solver.bestDefence(position)
  return { play: move && comboFor(game, game.turn as Seat, move), winnable }
}

export const answerRequest = (request: ThinkRequest) =>
  request.kind === 'turn' ? chooseIntent(request.view, request.difficulty) : answerEndgame(request.puzzle, request.game)
