import { describe, expect, it } from 'vitest'
import { chooseIntent } from '../ai/players'
import { DEFAULT_RULES, viewFrom } from '../engine'
import { dailyResult, summarizeHistory, type HistoryEntry } from './history'
import { readTable } from './savedTable'
import { defaultSettings, fromOldSettings, readSettings, type Settings } from './settings'
import { DAILY_DIFFICULTY, HUMAN, hasDailyUnderway, hasHandToResume, openTable, tableReducer, type Table } from './table'

function step(table: Table): Table {
  const { turn } = table.game
  return tableReducer(table, { type: 'act', seat: turn, intent: chooseIntent(viewFrom(table.game, turn), 'normal'), at: 5 })
}

function finish(table: Table): Table {
  let current = table
  while (current.game.phase !== 'over') current = step(current)
  return current
}

const dealt = (seed: number) =>
  tableReducer(openTable(null, 'normal'), { type: 'deal', seed, difficulty: 'normal', rules: DEFAULT_RULES })

describe('the table', () => {
  it('adds each finished hand to the scores and the history once', () => {
    const over = finish(dealt(8))
    expect(over.scores).toEqual(over.game.scores)
    expect(over.history).toHaveLength(1)
    expect(over.history[0].humanScore).toBe(over.game.scores[HUMAN])
    expect(step(over)).toBe(over)
  })

  it('takes back your last turn and everything after it', () => {
    let table = dealt(8)
    while (table.game.turn !== HUMAN) table = step(table)
    const before = table.game
    table = step(step(table))
    expect(tableReducer(table, { type: 'take_back' }).game).toEqual(before)
  })

  it('ignores a seat acting out of turn', () => {
    const table = dealt(8)
    const wrongSeat = ((table.game.turn + 1) % 3) as 0 | 1 | 2
    const intent = { kind: 'bid', action: { type: 'call' } } as const
    expect(tableReducer(table, { type: 'act', seat: wrongSeat, intent, at: 0 })).toBe(table)
  })

  it('deals the same daily hand to everyone, whatever they usually play', () => {
    const daily = (table: Table) => tableReducer(table, { type: 'deal_daily', dateKey: '2026-12-22' })
    const casual = daily(openTable(null, 'easy'))
    const doubled = daily(tableReducer(dealt(3), { type: 'deal', difficulty: 'hard', rules: { allowDouble: true, mingPai: true } }))
    expect(casual.game).toEqual(doubled.game)
    expect(casual.difficulty).toBe(DAILY_DIFFICULTY)
    expect(finish(casual).game).toEqual(finish(doubled).game)
  })

  it('does not take back turns in the daily deal', () => {
    let table = tableReducer(dealt(1), { type: 'deal_daily', dateKey: '2026-12-22' })
    while (table.undo.length === 0) table = step(table)
    expect(tableReducer(table, { type: 'take_back' })).toBe(table)
  })

  it('keeps your place in the daily deal, so leaving it is not a second try', () => {
    const daily = { type: 'deal_daily', dateKey: '2026-12-22' } as const
    let started = tableReducer(dealt(1), daily)
    while (started.game.phase !== 'play') started = step(started)
    expect(tableReducer(started, daily)).toBe(started)
    const elsewhere = tableReducer(started, { type: 'deal', seed: 4, difficulty: 'easy', rules: DEFAULT_RULES })
    expect(elsewhere.dailyKey).toBeNull()
    expect(hasDailyUnderway(elsewhere, daily.dateKey)).toBe(true)
    expect(tableReducer(elsewhere, daily)).toMatchObject({ game: started.game, dailyKey: daily.dateKey, difficulty: DAILY_DIFFICULTY })
  })

  it('keeps an ordinary hand waiting while the daily deal is played', () => {
    const started = step(step(dealt(9)))
    const done = finish(tableReducer(started, { type: 'deal_daily', dateKey: '2026-12-22' }))
    expect(hasHandToResume(done)).toBe(true)
    const back = tableReducer(done, { type: 'resume' })
    expect(back.game).toEqual(started.game)
    expect(back.parked).toBeNull()
  })

  it('says when nobody called and the cards were dealt again', () => {
    let table = dealt(8)
    const { dealSeed } = table.game
    const pass = { kind: 'bid', action: { type: 'pass_call' } } as const
    for (let turn = 0; turn < 3; turn++) table = tableReducer(table, { type: 'act', seat: table.game.turn, intent: pass, at: 0 })
    expect(table.game.dealSeed).not.toBe(dealSeed)
    expect(table.event?.redealt).toBe(true)
  })

  it('offers to resume only a hand that has started', () => {
    expect(hasHandToResume(dealt(8))).toBe(false)
    expect(hasHandToResume(step(step(dealt(9))))).toBe(true)
    expect(hasHandToResume(finish(dealt(8)))).toBe(false)
  })
})

function entry(partial: Partial<HistoryEntry>): HistoryEntry {
  return {
    id: 'x',
    at: 0,
    landlordWon: true,
    spring: 'none',
    multiplier: 1,
    humanScore: 1,
    humanWasLandlord: false,
    difficulty: 'normal',
    ...partial,
  }
}

describe('history', () => {
  it('counts wins and streaks, newest first', () => {
    const scores = [2, 1, -1, 3, 3, 3]
    const stats = summarizeHistory(scores.map((humanScore, index) => entry({ humanScore, humanWasLandlord: index === 0 })))
    expect(stats).toEqual({ games: 6, wins: 5, landlordGames: 1, landlordWins: 1, bestStreak: 3, currentStreak: 2 })
  })

  it('keeps the first try at a daily deal', () => {
    const tries = [entry({ dailyKey: 'd', humanScore: 8 }), entry({}), entry({ dailyKey: 'd', humanScore: -2 })]
    expect(dailyResult(tries, 'd')?.humanScore).toBe(-2)
    expect(dailyResult(tries, 'other')).toBeNull()
  })
})

describe('settings', () => {
  it('carries over choices from the first version', () => {
    const settings = { ...defaultSettings('en'), ...fromOldSettings({ lang: 'zh', difficulty: 'hard', mingPai: true }) }
    expect(settings).toMatchObject({ lang: 'zh', difficulty: 'hard', openHand: true, sound: true })
  })

  it('replaces damaged choices and keeps the rest', () => {
    const damaged = { cloth: 'plaid', names: null, sound: false, difficulty: 'hard', extra: 1 } as unknown as Partial<Settings>
    expect(readSettings(damaged, 'en')).toEqual({ ...defaultSettings('en'), sound: false, difficulty: 'hard' })
  })
})

describe('a saved table', () => {
  const reopen = (saved: unknown) => openTable(readTable(JSON.parse(JSON.stringify(saved))), 'normal')

  it('comes back exactly as it was', () => {
    const table = { ...step(step(dealt(9))), event: null }
    expect(reopen(table)).toEqual({ ...table, dealId: 0 })
  })

  it.each([null, 7, 'x', [], { game: {} }, { game: null, scores: 'x' }, { history: null }, { game: { ...dealt(8).game, hands: [[], [], []] } }])(
    'opens with a fresh deal when the save is %j',
    (saved) => {
      const table = reopen(saved)
      expect(table.game.hands.map((hand) => hand.length)).toEqual([17, 17, 17])
      expect(table.scores).toEqual([0, 0, 0])
      expect(table.history).toEqual([])
    },
  )

  it('keeps the record when only the hand is damaged', () => {
    const played = finish(dealt(8))
    const table = reopen({ ...played, game: {}, history: [...played.history, null] })
    expect(table.history).toEqual(played.history)
    expect(table.scores).toEqual(played.scores)
  })
})
