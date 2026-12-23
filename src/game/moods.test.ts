import { expect, test } from 'vitest'
import { applyPlay } from '../engine'
import { combo, midHand } from '../engine/testCards'
import { momentOf } from './moments'
import { moodOf } from './moods'

const bombed = midHand({ hands: [[3, 4, 5], [6, 7, 8], [9, 10, 11]], turn: 1, toBeat: { ranks: [13, 13, 13, 13], by: 0 } })

test('a bomb makes its owner fierce and the other side worried', () => {
  expect([0, 1, 2].map((seat) => moodOf(bombed, seat as 0 | 1 | 2, null))).toEqual(['angry', 'worried', 'worried'])
})

test('someone about to go out is happy, their partner is calm and their rival worries', () => {
  const game = midHand({ hands: [[3, 4, 5], [6], [9, 10, 11]] })
  expect([0, 1, 2].map((seat) => moodOf(game, seat as 0 | 1 | 2, null))).toEqual(['worried', 'happy', 'calm'])
})

test('a reaction shows until the hand ends, then the score decides', () => {
  const game = midHand({ hands: [[3], [6, 7, 8], [9, 10, 11]] })
  expect(moodOf(game, 1, 'grr')).toBe('angry')
  const over = applyPlay(game, 0, { type: 'play', combo: { ...combo(3), cards: game.hands[0] } })
  expect(moodOf(over, 0, 'grr')).toBe('happy')
  expect(moodOf(over, 1, 'haha')).toBe('sad')
})

test('only the big plays get a show', () => {
  const played = (...ranks: number[]) => momentOf(bombed, { id: 1, seat: 0, action: { type: 'play', combo: combo(...ranks) } })
  expect(played(3)).toBeNull()
  expect(played(4, 4, 4, 4)).toBe('bomb')
  expect(played(16, 17)).toBe('rocket')
  expect(played(5, 5, 5, 6, 6, 6)).toBe('plane')
})
