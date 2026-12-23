import { expect, test } from 'vitest'
import { cards, combo } from '../engine/testCards'
import { wholePlayFor } from './smartPick'

const [firstEight, secondEight, nine] = cards([8, 8, 9])
const eights = { ...combo(8, 8), cards: [firstEight, secondEight] }

test('one tap lifts a whole pair to answer a pair', () => {
  expect(wholePlayFor(secondEight, [eights], combo(5, 5))).toEqual([firstEight.id, secondEight.id])
})

test('a tap lifts one card when leading, answering a single or tapping something that cannot answer', () => {
  expect(wholePlayFor(firstEight, [eights], null)).toBeNull()
  expect(wholePlayFor(firstEight, [eights], combo(5))).toBeNull()
  expect(wholePlayFor(nine, [eights], combo(5, 5))).toBeNull()
})
