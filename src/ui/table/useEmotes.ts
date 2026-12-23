import { useEffect, useRef, useState } from 'react'
import { isBomb, type Seat } from '../../engine'
import type { EmoteId } from '../../game/emotes'
import { HUMAN, type Table } from '../../game/table'
import type { Emote } from './Seats'

const REACTION_CHANCE = 0.4
const REACTION_DELAY = 700

/** What an opponent might say about the last play, if it was worth a reaction. */
function reactionTo({ game, event }: Table): { seat: Seat; id: EmoteId } | null {
  if (event?.action.type !== 'play' || !isBomb(event.action.combo)) return null
  const seat = ([1, 2] as Seat[]).find((other) => other !== event.seat)!
  const sameSide = (seat === game.bid.landlord) === (event.seat === game.bid.landlord)
  return { seat, id: sameSide ? 'bravo' : 'oof' }
}

/** Reactions around the table: yours when you pick one, and now and then one from the others. */
export function useEmotes(table: Table) {
  const [emote, setEmote] = useState<Emote | null>(null)
  const nextKey = useRef(0)
  const show = (seat: Seat, id: EmoteId) => setEmote({ key: nextKey.current++, seat, id })

  useEffect(() => {
    const reaction = reactionTo(table)
    if (!reaction || Math.random() > REACTION_CHANCE) return
    const timer = setTimeout(() => show(reaction.seat, reaction.id), REACTION_DELAY)
    return () => clearTimeout(timer)
  }, [table])

  return { emote, react: (id: EmoteId) => show(HUMAN, id) }
}
