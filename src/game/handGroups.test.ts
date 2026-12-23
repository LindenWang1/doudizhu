import { describe, expect, it } from 'vitest'
import type { Card } from '../engine'
import {
  flattenAndSort,
  groupSelection,
  moveGroup,
  sortWithinGroups,
  syncGroups,
  ungroupSelection,
} from './handGroups'

function c(id: number, rank: number, suit: Card['suit'] = 'S'): Card {
  return { id, rank, suit }
}

describe('handGroups', () => {
  const hand = [c(1, 3), c(2, 5), c(3, 5), c(4, 15), c(5, 10)]

  it('syncs by dropping played and appending new', () => {
    const groups = [[1, 2, 3], [4]]
    const nextHand = [c(2, 5), c(3, 5), c(5, 10), c(6, 7)]
    const synced = syncGroups(groups, nextHand, 'rank')
    expect(synced.flat().sort()).toEqual([2, 3, 5, 6])
    expect(synced.flat()).toContain(6)
  })

  it('groups selection into a cluster', () => {
    const groups = [[1, 2, 3, 4, 5]]
    const next = groupSelection(groups, new Set([2, 4]))
    expect(next).toEqual([[2, 4], [1, 3, 5]])
  })

  it('ungroups by flattening then re-sorting by rank', () => {
    const groups = [[4], [1, 2], [5, 3]]
    expect(ungroupSelection(groups, new Set([1, 2]), hand, 'rank')).toEqual([
      [1, 2, 3, 5, 4],
    ])
  })

  it('ungroups a single cluster by re-sorting when hand given', () => {
    const groups = [[4, 1, 2]]
    const partial = [c(1, 3), c(2, 5), c(4, 15)]
    expect(ungroupSelection(groups, new Set([1, 2]), partial, 'rank')).toEqual([
      [1, 2, 4],
    ])
  })

  it('moves a group left/right', () => {
    const groups = [[1], [2, 3], [4]]
    expect(moveGroup(groups, new Set([2]), -1)).toEqual([[2, 3], [1], [4]])
    expect(moveGroup(groups, new Set([2]), 1)).toEqual([[1], [4], [2, 3]])
  })

  it('sorts within groups', () => {
    const groups = [[4, 1, 2], [5, 3]]
    const sorted = sortWithinGroups(groups, hand, 'rank')
    expect(sorted[0]).toEqual([1, 2, 4])
    expect(sorted[1]).toEqual([3, 5])
  })

  it('flattens and sorts', () => {
    expect(flattenAndSort(hand, 'rank').flat()).toEqual([1, 2, 3, 5, 4])
  })
})
