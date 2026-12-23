import { useEffect, useReducer } from 'react'
import { think } from '../ai/think'
import { viewFrom } from '../engine'
import type { HistoryEntry } from '../game/history'
import type { Pace, Settings } from '../game/settings'
import { readSaved, save } from '../game/storage'
import { HUMAN, openTable, tableReducer, type Scores, type Table, type TableAction } from '../game/table'

const TABLE_KEY = 'ddz-table-v2'
const OLD_HISTORY_KEY = 'ddz-history-v1'
const OLD_SCORES_KEY = 'ddz-session-v1'

function loadTable(settings: Settings): Table {
  const saved = readSaved<Partial<Table>>(TABLE_KEY)
  if (saved) return openTable(saved, settings.difficulty)
  const history = readSaved<HistoryEntry[]>(OLD_HISTORY_KEY) ?? []
  const scores = readSaved<{ scores: Scores }>(OLD_SCORES_KEY)?.scores ?? [0, 0, 0]
  return openTable({ history, scores }, settings.difficulty)
}

/** The least time a computer player takes, so you can follow what happened. */
const TURN_MS: Record<Pace, number> = { slow: 1700, normal: 950, fast: 420 }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function useComputerTurns({ game, difficulty }: Table, dispatch: (action: TableAction) => void, pace: Pace, seated: boolean) {
  useEffect(() => {
    if (!seated || game.phase === 'over' || game.turn === HUMAN) return
    let stale = false
    const { turn } = game
    void Promise.all([think(viewFrom(game, turn), difficulty), wait(TURN_MS[pace])]).then(([intent]) => {
      if (!stale) dispatch({ type: 'act', seat: turn, intent, at: Date.now() })
    })
    return () => {
      stale = true
    }
  }, [game, difficulty, dispatch, pace, seated])
}

/** The table and everything that keeps it moving: saved progress and the computer players. */
export function useTable(settings: Settings, seated: boolean) {
  const [table, dispatch] = useReducer(tableReducer, settings, loadTable)
  useEffect(() => save(TABLE_KEY, { ...table, event: null }), [table])
  useComputerTurns(table, dispatch, settings.pace, seated)
  return [table, dispatch] as const
}
