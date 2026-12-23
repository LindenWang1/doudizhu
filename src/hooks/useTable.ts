import { useEffect, useReducer } from 'react'
import { think } from '../ai/think'
import { viewFrom } from '../engine'
import { readTable } from '../game/savedTable'
import type { Pace, Settings } from '../game/settings'
import { readSaved, save } from '../game/storage'
import { HUMAN, openTable, tableReducer, type Table, type TableAction } from '../game/table'

const TABLE_KEY = 'ddz-table-v2'
const OLD_HISTORY_KEY = 'ddz-history-v1'
const OLD_SCORES_KEY = 'ddz-session-v1'

function loadTable(settings: Settings): Table {
  const saved = readSaved<unknown>(TABLE_KEY) ?? {
    history: readSaved<unknown>(OLD_HISTORY_KEY),
    scores: readSaved<{ scores: unknown }>(OLD_SCORES_KEY)?.scores,
  }
  return openTable(readTable(saved), settings.difficulty)
}

/** Drops the hand on the table but keeps the record and the scores. */
export function forgetTable() {
  const { history, scores } = readTable(readSaved<unknown>(TABLE_KEY))
  save(TABLE_KEY, { history, scores })
}

/** The least time a computer player takes, so you can follow what happened. */
export const TURN_MS: Record<Pace, number> = { slow: 1700, normal: 950, fast: 420 }

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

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
