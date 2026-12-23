import { choosePlay } from '../ai/players'
import { partnerOf, viewFrom, type ComboKind, type GameState } from '../engine'
import { HUMAN } from './table'

export type CoachLine = 'call' | 'grab' | 'pass' | 'passToPartner' | 'finish' | ComboKind

export interface Advice {
  line: CoachLine
  /** The cards to lift for the player, or none when the advice is to pass or bid. */
  cardIds: number[]
}

function adviseOnPlay(game: GameState): Advice {
  const action = choosePlay(viewFrom(game, HUMAN), 'normal')
  if (action.type === 'pass') {
    const partnerLeads = game.trick.lastPlayer === partnerOf(game, HUMAN)
    return { line: partnerLeads ? 'passToPartner' : 'pass', cardIds: [] }
  }
  const { kind, cards } = action.combo
  const isLast = cards.length === game.hands[HUMAN].length
  return { line: isLast ? 'finish' : kind, cardIds: cards.map((card) => card.id) }
}

/** What to do now and why, for someone playing their first hand. Null when it isn't their turn. */
export function adviceFor(game: GameState): Advice | null {
  if (game.turn !== HUMAN) return null
  if (game.phase === 'play') return adviseOnPlay(game)
  return game.phase === 'call' || game.phase === 'grab' ? { line: game.phase, cardIds: [] } : null
}
