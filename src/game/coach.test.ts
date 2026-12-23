import { describe, expect, it } from 'vitest'
import { chooseIntent } from '../ai/players'
import { comboThatBeats, viewFrom, type SeatIntent } from '../engine'
import { adviceFor, type Advice } from './coach'
import { HUMAN, openTable, tableReducer, type Table } from './table'

const guided = () => tableReducer(openTable(null, 'normal'), { type: 'deal_guided' })

function follow({ game }: Table, { line, cardIds }: Advice): SeatIntent {
  if (line === 'call' || line === 'grab') return { kind: 'bid', action: { type: line } }
  if (cardIds.length === 0) return { kind: 'play', action: { type: 'pass' } }
  const cards = game.hands[HUMAN].filter((card) => cardIds.includes(card.id))
  return { kind: 'play', action: { type: 'play', combo: comboThatBeats(cards, game.trick.lastCombo)! } }
}

describe('the guided hand', () => {
  it('ends in a win for someone who follows every step, and shows them several shapes', () => {
    let table = guided()
    const lines: string[] = []
    while (table.game.phase !== 'over') {
      const { game } = table
      const advice = adviceFor(game)
      if (advice) lines.push(advice.line)
      const intent = advice ? follow(table, advice) : chooseIntent(viewFrom(game, game.turn), table.difficulty)
      table = tableReducer(table, { type: 'act', seat: game.turn, intent, at: 0 })
    }
    expect(table.game.scores[HUMAN]).toBeGreaterThan(0)
    expect(lines[0]).toBe('call')
    expect(lines.at(-1)).toBe('finish')
    expect(new Set(lines).size).toBeGreaterThanOrEqual(7)
  })

  it('stays quiet while someone else is thinking', () => {
    const { game } = guided()
    expect(adviceFor({ ...game, turn: 1 })).toBeNull()
  })
})
