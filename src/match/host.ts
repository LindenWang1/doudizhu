import { applyIntent, type Difficulty, type GameState, type Seat, type SeatIntent } from '../engine'
import type { SeatAdapter } from './adapters'
import type { TurnChannel } from './channel'

export class IntentRejectedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'IntentRejectedError'
  }
}

/** Apply a validated seat intent; pure engine step used by local and future net hosts. */
export function applySeatIntent(
  state: GameState,
  seat: Seat,
  intent: SeatIntent,
): GameState {
  if (state.phase === 'over') throw new IntentRejectedError('Game over')
  if (state.turn !== seat) throw new IntentRejectedError('Not your turn')
  return applyIntent(state, seat, intent)
}

export interface MatchHostOptions {
  adapters: SeatAdapter[]
  channel?: TurnChannel
  difficulty: Difficulty
  human: Seat
}

/**
 * Thin match host: owns adapters + optional channel.
 * SP UI can call applyHumanIntent / stepAi; online host would drain channel intents.
 */
export function createMatchHost(opts: MatchHostOptions) {
  const bySeat = new Map(opts.adapters.map((a) => [a.seat, a]))

  function publish(state: GameState) {
    opts.channel?.publish(state)
  }

  function applyHumanIntent(state: GameState, intent: SeatIntent): GameState {
    const next = applySeatIntent(state, opts.human, intent)
    publish(next)
    return next
  }

  /** One AI (or auto) seat action when it is not the human's turn. */
  function stepAi(state: GameState): GameState {
    if (state.phase === 'over' || state.turn === opts.human) return state
    const adapter = bySeat.get(state.turn)
    if (!adapter?.propose) return state
    const intent = adapter.propose(state, opts.difficulty)
    if (!intent) return state
    const next = applySeatIntent(state, state.turn, intent)
    publish(next)
    return next
  }

  return { applyHumanIntent, stepAi, publish, human: opts.human }
}

export type MatchHost = ReturnType<typeof createMatchHost>
