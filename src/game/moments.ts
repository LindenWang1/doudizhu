import { isBomb, type GameState } from '../engine'
import { HUMAN, type TableEvent } from './table'

/** Plays and endings big enough to stop and look at. */
export type Moment = 'rocket' | 'bomb' | 'plane' | 'spring'

const isPlane = (kind: string) => kind.startsWith('airplane')

/** What just happened that deserves a show, if anything. A bomb outranks the spring it may finish. */
export function momentOf(game: GameState, event: TableEvent | null): Moment | null {
  if (event?.action.type !== 'play') return null
  const { combo } = event.action
  if (combo.kind === 'rocket') return 'rocket'
  if (isBomb(combo)) return 'bomb'
  if (game.phase === 'over' && game.spring !== 'none') return 'spring'
  return isPlane(combo.kind) ? 'plane' : null
}

export const youWon = (game: GameState) => game.phase === 'over' && game.scores[HUMAN] > 0
