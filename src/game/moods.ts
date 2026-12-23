import { isBomb, type GameState, type Seat } from '../engine'
import type { EmoteId } from './emotes'

export type Mood = 'calm' | 'happy' | 'worried' | 'angry' | 'sad'

const EMOTE_MOODS: Record<EmoteId, Mood> = { nice: 'happy', haha: 'happy', bravo: 'happy', oof: 'worried', grr: 'angry' }

const NEARLY_OUT = 2

const onSameSide = ({ bid }: GameState, one: Seat, other: Seat) => (one === bid.landlord) === (other === bid.landlord)

/** How a face takes the bomb on the table: fierce if it's their own, shaken if it came from the other side. */
function moodAfterBomb(game: GameState, seat: Seat): Mood | null {
  const { lastCombo, lastPlayer } = game.trick
  if (!lastCombo || lastPlayer === null || !isBomb(lastCombo)) return null
  if (lastPlayer === seat) return 'angry'
  return onSameSide(game, lastPlayer, seat) ? 'happy' : 'worried'
}

function moodNearTheEnd(game: GameState, seat: Seat): Mood {
  const nearlyOut = (other: Seat) => game.hands[other].length <= NEARLY_OUT
  if (nearlyOut(seat)) return 'happy'
  const rivals = ([0, 1, 2] as Seat[]).filter((other) => !onSameSide(game, other, seat))
  return rivals.some(nearlyOut) ? 'worried' : 'calm'
}

/** What a face at the table shows. It only uses what everyone can already see. */
export function moodOf(game: GameState, seat: Seat, emote: EmoteId | null): Mood {
  if (game.phase === 'over') return game.scores[seat] > 0 ? 'happy' : 'sad'
  if (emote) return EMOTE_MOODS[emote]
  if (game.phase !== 'play') return 'calm'
  return moodAfterBomb(game, seat) ?? moodNearTheEnd(game, seat)
}
