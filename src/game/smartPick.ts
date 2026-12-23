import type { Card, Combo } from '../engine'

const isBody = (combo: Combo, card: Card) => combo.cards.filter(({ rank }) => rank === card.rank).length > 1 || combo.kind === 'straight'

/** The cards to swap in so the one you tapped is really among them, whatever its suit. */
function includingTapped(combo: Combo, tapped: Card): number[] {
  const ids = combo.cards.map(({ id }) => id)
  if (ids.includes(tapped.id)) return ids
  const twin = combo.cards.find(({ rank }) => rank === tapped.rank)!
  return ids.map((id) => (id === twin.id ? tapped.id : id))
}

/**
 * One tap can lift a whole answer. Tapping an 8 when a pair is on the table lifts both eights.
 * Null when the tap should just lift that card, as it does when you lead or something is already picked.
 */
export function wholePlayFor(tapped: Card, answers: Combo[], toBeat: Combo | null): number[] | null {
  if (!toBeat || toBeat.kind === 'single') return null
  const answer = answers.find((combo) => combo.kind === toBeat.kind && isBody(combo, tapped))
  return answer ? includingTapped(answer, tapped) : null
}
