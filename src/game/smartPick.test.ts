import { expect, test } from 'vitest'
import type { Card, Combo } from '../engine'
import { cards, combo } from '../engine/testCards'
import { liftFor, type Lift } from './smartPick'

const hand = cards([3, 8, 8, 9, 9, 9, 9])
const [three, firstEight, secondEight, ...nines] = hand
const eights = { ...combo(8, 8), cards: [firstEight, secondEight] }
const pairOfNines = { ...combo(9, 9), cards: nines.slice(0, 2) }
const ninesWithThree = { ...combo(9, 9, 9, 3), cards: [...nines.slice(0, 3), three] }
const ids = (picked: Card[]) => picked.map(({ id }) => id)

/** The cards left standing after tapping these in turn, the way the table applies each tap. */
function tapAll(taps: Card[], answers: Combo[], toBeat: Combo | null): number[] {
  let picked: number[] = []
  let lift: Lift | null = null
  for (const card of taps) {
    lift = liftFor({ card, hand, picked: hand.filter(({ id }) => picked.includes(id)), lift, answers, toBeat })
    const toggled = picked.includes(card.id) ? picked.filter((id) => id !== card.id) : [...picked, card.id]
    picked = lift?.ids ?? toggled
  }
  return picked.sort((a, b) => a - b)
}

test('one tap lifts a whole pair to answer a pair', () => {
  expect(tapAll([secondEight], [eights], combo(5, 5))).toEqual(ids([firstEight, secondEight]))
})

test('a tap lifts one card when leading, answering a single or tapping something that cannot answer', () => {
  expect(tapAll([firstEight], [eights], null)).toEqual([firstEight.id])
  expect(tapAll([firstEight], [eights], combo(5))).toEqual([firstEight.id])
  expect(tapAll([three], [eights], combo(5, 5))).toEqual([three.id])
})

test('tapping both cards of a pair keeps the pair, and tapping one again puts it back', () => {
  expect(tapAll([firstEight, secondEight], [eights], combo(5, 5))).toEqual(ids([firstEight, secondEight]))
  expect(tapAll([firstEight, secondEight, secondEight], [eights], combo(5, 5))).toEqual([firstEight.id])
})

test('tapping four of a kind one by one makes the bomb, in any order', () => {
  const orders = [nines, [...nines].reverse(), [nines[2], nines[3], nines[0], nines[1]]]
  for (const order of orders) {
    expect(tapAll(order, [ninesWithThree], combo(5, 5, 5, 4))).toEqual(ids(nines))
    expect(tapAll(order, [pairOfNines], combo(5, 5))).toEqual(ids(nines))
  }
})

test('tapping the nine that was left behind goes straight to the bomb and puts the three back', () => {
  expect(tapAll([nines[0], nines[3]], [ninesWithThree], combo(5, 5, 5, 4))).toEqual(ids(nines))
})

test('once you change the lifted cards yourself, taps go back to one card at a time', () => {
  expect(tapAll([nines[0], three, nines[1]], [ninesWithThree], combo(5, 5, 5, 4))).toEqual(ids([nines[0], nines[2]]))
})
