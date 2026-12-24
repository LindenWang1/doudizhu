import type { Card, Combo } from '../engine'

/** Cards lifted together by one tap. */
export interface Lift {
  ids: number[]
  /** The rank being picked, and which of its cards you have tapped yourself. */
  rank: number
  tapped: number[]
}

interface Tap {
  card: Card
  hand: Card[]
  picked: Card[]
  lift: Lift | null
  answers: Combo[]
  toBeat: Combo | null
}

const isBody = (combo: Combo, card: Card) => combo.cards.filter(({ rank }) => rank === card.rank).length > 1 || combo.kind === 'straight'

/** The cards to swap in so the one you tapped is really among them, whatever its suit. */
function includingTapped(combo: Combo, tapped: Card): number[] {
  const ids = combo.cards.map(({ id }) => id)
  if (ids.includes(tapped.id)) return ids
  const twin = combo.cards.find(({ rank }) => rank === tapped.rank)!
  return ids.map((id) => (id === twin.id ? tapped.id : id))
}

/** One tap can lift a whole answer. Tapping an 8 when a pair is on the table lifts both eights. */
function wholeAnswer({ card, answers, toBeat }: Tap): Lift | null {
  if (!toBeat || toBeat.kind === 'single') return null
  const answer = answers.find((combo) => combo.kind === toBeat.kind && isBody(combo, card))
  return answer ? { ids: includingTapped(answer, card), rank: card.rank, tapped: [card.id] } : null
}

const isUntouched = (lift: Lift, picked: Card[]) => lift.ids.length === picked.length && picked.every(({ id }) => lift.ids.includes(id))

/**
 * Tapping more of the same rank picks them one by one, even though the first tap already lifted some.
 * A card the lift left behind means you want the bomb, if you hold all four.
 */
function moreOfTheSame({ card, hand, picked }: Tap, lift: Lift): Lift | null {
  if (card.rank !== lift.rank || lift.tapped.includes(card.id) || !isUntouched(lift, picked)) return null
  const tapped = [...lift.tapped, card.id]
  if (lift.ids.includes(card.id)) return { ...lift, tapped }
  const sameRank = hand.filter(({ rank }) => rank === card.rank)
  return sameRank.length === 4 ? { ids: sameRank.map(({ id }) => id), rank: card.rank, tapped } : null
}

/** What a tap should lift, or null when it should just pick up or put back that one card. */
export function liftFor(tap: Tap): Lift | null {
  if (tap.picked.length === 0) return wholeAnswer(tap)
  return tap.lift && moreOfTheSame(tap, tap.lift)
}
