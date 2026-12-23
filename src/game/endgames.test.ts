import { expect, test } from 'vitest'
import { createSolver } from '../ai/endgame'
import { answerEndgame } from '../ai/answers'
import { applyIntent } from '../engine'
import { ALL_ENDGAMES, endgameTable, positionOf } from './endgames'

test('every puzzle is different', () => {
  expect(new Set(ALL_ENDGAMES).size).toBe(ALL_ENDGAMES.length)
})

test.each(ALL_ENDGAMES)('%s has exactly one winning first play, and it wins against the best defence', (puzzle) => {
  let game = endgameTable(puzzle)
  expect(createSolver().winningMoves(positionOf(game))).toHaveLength(1)
  for (let turn = 0; turn < 60 && game.phase !== 'over'; turn++) {
    const { play } = answerEndgame(puzzle, game)
    game = applyIntent(game, game.turn, { kind: 'play', action: play ? { type: 'play', combo: play } : { type: 'pass' } })
  }
  expect(game.landlordWon).toBe(true)
}, 30000)
