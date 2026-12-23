import { useState } from 'react'
import { sortCards, type Card, type SortMode } from '../engine'
import { cardsByGroups, groupSelection, moveGroup, syncGroups, ungroupSelection, type HandGroups } from '../game/handGroups'

function withToggled(ids: ReadonlySet<number>, id: number): ReadonlySet<number> {
  const next = new Set(ids)
  if (!next.delete(id)) next.add(id)
  return next
}

/** Your cards as you have arranged them, and which ones you have picked up. */
export function useHand(hand: Card[], sortMode: SortMode) {
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set())
  const [groups, setGroups] = useState<HandGroups | null>(null)

  const arranged = groups ? syncGroups(groups, hand, sortMode) : [sortCards(hand, sortMode).map((card) => card.id)]
  const pickedCards = hand.filter((card) => picked.has(card.id))
  const pickedIds = new Set(pickedCards.map((card) => card.id))
  const touchedGroup = arranged.find((group) => group.some((id) => pickedIds.has(id)))

  const keepIfSplit = (next: HandGroups) => setGroups(next.length > 1 ? next : null)

  return {
    groups: cardsByGroups(hand, arranged),
    picked: pickedIds,
    pickedCards,
    pick: (ids: number[]) => setPicked(new Set(ids)),
    toggle: (id: number) => setPicked((current) => withToggled(current, id)),
    clear: () => setPicked(new Set()),
    resort: () => setGroups(null),
    canGroup: pickedCards.length > 1 && touchedGroup?.length !== pickedCards.length,
    canUngroup: arranged.length > 1 && pickedCards.length > 0,
    group: () => keepIfSplit(groupSelection(arranged, pickedIds)),
    ungroup: () => keepIfSplit(ungroupSelection(arranged, pickedIds, hand, sortMode)),
    moveGroup: (direction: -1 | 1) => keepIfSplit(moveGroup(arranged, pickedIds, direction)),
  }
}

export type HandState = ReturnType<typeof useHand>
