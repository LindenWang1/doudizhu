import type { Hints } from '../ai/hints'
import { partnerOf, selectionProblem, type Card, type GameState, type Seat } from '../engine'
import type { Copy } from '../i18n'
import { HUMAN } from './table'

export type TipId = 'call' | 'grab' | 'lead' | 'follow' | 'partner'

const isYourTurn = (game: GameState) => game.turn === HUMAN && game.phase !== 'over'

function grabPrompt({ bid }: GameState, nameOf: (seat: Seat) => string, copy: Copy): string {
  const wasTakenFromYou = bid.calledBy === HUMAN && bid.landlord !== HUMAN
  return wasTakenFromYou ? copy.prompts.grabBack(nameOf(bid.landlord!)) : copy.prompts.grab(nameOf(bid.calledBy!))
}

function followPrompt(game: GameState, hints: Hints, nameOf: (seat: Seat) => string, copy: Copy): string {
  if (hints.plays.length === 0) return copy.prompts.noAnswer
  if (hints.passLooksBetter) return copy.prompts.passLooksBetter
  return copy.prompts.follow(nameOf(game.trick.lastPlayer!), copy.comboNoArticle(game.trick.lastCombo!))
}

function playPrompt(game: GameState, hints: Hints, nameOf: (seat: Seat) => string, copy: Copy): string {
  if (game.trick.lastCombo) return followPrompt(game, hints, nameOf, copy)
  const opening = game.playedPile.length === 0
  return opening ? copy.prompts.kittyYours : copy.prompts.lead
}

/** One line saying what the table is waiting for. */
export function promptFor(game: GameState, hints: Hints, nameOf: (seat: Seat) => string, copy: Copy): string {
  if (game.phase === 'over') return ''
  if (!isYourTurn(game)) return copy.table.thinking(nameOf(game.turn))
  if (game.phase === 'call') return copy.prompts.call
  if (game.phase === 'grab') return grabPrompt(game, nameOf, copy)
  if (game.phase === 'double') return copy.prompts.double
  return playPrompt(game, hints, nameOf, copy)
}

/** The tip that fits this moment, if there is one. */
export function tipFor(game: GameState): TipId | null {
  if (!isYourTurn(game) || game.phase === 'double') return null
  if (game.phase === 'call' || game.phase === 'grab') return game.phase
  if (!game.trick.lastCombo) return 'lead'
  return game.trick.lastPlayer === partnerOf(game, HUMAN) ? 'partner' : 'follow'
}

/** Why the picked cards can't be played, or null when they can or nothing is picked. */
export function problemWith(game: GameState, picked: Card[], copy: Copy): string | null {
  if (picked.length === 0 || !isYourTurn(game) || game.phase !== 'play') return null
  const problem = selectionProblem(picked, game.trick.lastCombo)
  return problem && copy.problems[problem]
}
