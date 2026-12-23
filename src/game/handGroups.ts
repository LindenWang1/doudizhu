import { sortCards, type Card, type SortMode } from '../engine'

/** Ordered clusters of card ids for the human hand (persist for one deal). */
export type HandGroups = number[][]

export function groupsFromHand(hand: Card[], mode: SortMode): HandGroups {
  return [sortCards(hand, mode).map((c) => c.id)]
}

/** Drop missing ids; append brand-new ids into the last group (or a new one). */
export function syncGroups(
  groups: HandGroups,
  hand: Card[],
  mode: SortMode,
): HandGroups {
  const live = new Set(hand.map((c) => c.id))
  const kept = groups
    .map((g) => g.filter((id) => live.has(id)))
    .filter((g) => g.length > 0)
  const seen = new Set(kept.flat())
  const missing = sortCards(
    hand.filter((c) => !seen.has(c.id)),
    mode,
  ).map((c) => c.id)
  if (missing.length === 0) return kept.length > 0 ? kept : groupsFromHand(hand, mode)
  if (kept.length === 0) return [missing]
  return [...kept.slice(0, -1), [...kept[kept.length - 1], ...missing]]
}

export function cardsByGroups(hand: Card[], groups: HandGroups): Card[][] {
  const byId = new Map(hand.map((c) => [c.id, c]))
  return groups
    .map((g) => g.map((id) => byId.get(id)).filter((c): c is Card => !!c))
    .filter((g) => g.length > 0)
}

/** Pull selected ids into one new group at the index of the first touched group. */
export function groupSelection(groups: HandGroups, selected: Set<number>): HandGroups {
  if (selected.size < 2) return groups
  const selectedList: number[] = []
  let firstGi = -1
  for (let gi = 0; gi < groups.length; gi++) {
    for (const id of groups[gi]) {
      if (selected.has(id)) {
        if (firstGi < 0) firstGi = gi
        selectedList.push(id)
      }
    }
  }
  if (selectedList.length < 2) return groups

  const remainder = groups
    .map((g) => g.filter((id) => !selected.has(id)))
    .filter((g) => g.length > 0)

  // Map original firstGi onto remainder index (count non-empty groups before it)
  let insertAt = 0
  for (let gi = 0; gi < firstGi; gi++) {
    if (groups[gi].some((id) => !selected.has(id))) insertAt++
  }
  const next = [...remainder]
  next.splice(insertAt, 0, selectedList)
  return next
}

/**
 * 拆组: flatten clusters, then optionally re-sort by mode so cards
 * drop back into rank/suit order (not a stuck left pile).
 */
export function ungroupSelection(
  groups: HandGroups,
  selected: Set<number>,
  hand?: Card[],
  mode: SortMode = 'rank',
): HandGroups {
  if (selected.size === 0) return groups
  if (!groups.some((g) => g.some((id) => selected.has(id)))) return groups
  if (groups.length <= 1) {
    return hand ? groupsFromHand(hand, mode) : groups
  }
  const flat = groups.flat()
  if (!hand) return [flat]
  return groupsFromHand(hand, mode)
}

export function moveGroup(
  groups: HandGroups,
  selected: Set<number>,
  dir: -1 | 1,
): HandGroups {
  if (selected.size === 0) return groups
  const gi = groups.findIndex((g) => g.some((id) => selected.has(id)))
  if (gi < 0) return groups
  const to = gi + dir
  if (to < 0 || to >= groups.length) return groups
  const next = groups.map((g) => [...g])
  const tmp = next[gi]
  next[gi] = next[to]
  next[to] = tmp
  return next
}
