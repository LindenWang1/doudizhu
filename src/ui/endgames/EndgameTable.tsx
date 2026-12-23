import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { EndgameAnswer } from '../../ai/answers'
import { solveEndgame } from '../../ai/think'
import { legalMoves, type GameState, type PlayAction, type Seat } from '../../engine'
import { endgameTable } from '../../game/endgames'
import type { Settings } from '../../game/settings'
import { playCue } from '../../game/sound'
import { canTakeBack, HUMAN, openTable, tableReducer, type Table } from '../../game/table'
import { TURN_MS, wait } from '../../hooks/useTable'
import { useCues } from '../../hooks/useCues'
import { useCopy } from '../../i18n'
import { Button } from '../kit/Button'
import { DeedPaper } from '../table/DeedPaper'
import { LEFT, nameOf, RIGHT } from '../table/seatNames'
import { TableScreen } from '../table/TableScreen'
import { useEmotes } from '../table/useEmotes'

const OPEN_SEATS: Seat[] = [LEFT, RIGHT]

const setUp = (puzzle: string): Table => openTable({ game: endgameTable(puzzle) }, 'hard')

const toAction = ({ play }: EndgameAnswer): PlayAction => (play ? { type: 'play', combo: play } : { type: 'pass' })

/** The farmers see everything too, and always find their best defence. */
function usePuzzle(puzzle: string, settings: Settings) {
  const [table, dispatch] = useReducer(tableReducer, puzzle, setUp)
  const { game } = table
  useEffect(() => {
    if (game.phase === 'over' || game.turn === HUMAN) return
    let stale = false
    const { turn } = game
    void Promise.all([solveEndgame(puzzle, game), wait(TURN_MS[settings.pace])]).then(([answer]) => {
      if (!stale) dispatch({ type: 'act', seat: turn, intent: { kind: 'play', action: toAction(answer) }, at: Date.now() })
    })
    return () => {
      stale = true
    }
  }, [game, puzzle, settings.pace])
  return [table, dispatch] as const
}

/** A hint is the real answer here. It also says so when a turn has to be taken back. */
function useAnswers(puzzle: string, game: GameState) {
  const { endgames } = useCopy()
  const [note, setNote] = useState<{ game: GameState; text: string } | null>(null)
  async function hint(pick: (ids: number[]) => void) {
    const { play, winnable } = await solveEndgame(puzzle, game)
    if (play && winnable) pick(play.cards.map((card) => card.id))
    else setNote({ game, text: winnable ? endgames.passNow : endgames.tooLate })
  }
  return { hint, note: note?.game === game ? note.text : null }
}

interface EndgameResultProps {
  won: boolean
  onNext: (() => void) | null
  onAgain: () => void
  onShelf: () => void
}

function EndgameResult({ won, onNext, onAgain, onShelf }: EndgameResultProps) {
  const { endgames } = useCopy()
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => first.current?.focus({ preventScroll: true }), [])
  const goesOn = won && onNext !== null
  return (
    <DeedPaper title={won ? endgames.solved : endgames.missed} summary={won ? endgames.solvedNote : endgames.missedNote} stamp={won ? '妙手' : '再来'}>
      <div className="mt-6 flex flex-wrap gap-2 short:mt-3">
        {goesOn && (
          <Button ref={first} variant="primary" onClick={onNext}>
            {endgames.next}
          </Button>
        )}
        <Button ref={goesOn ? undefined : first} variant={goesOn ? 'secondary' : 'primary'} onClick={onAgain}>
          {endgames.again}
        </Button>
        <Button variant="ghost" onClick={onShelf}>
          {endgames.all}
        </Button>
      </div>
    </DeedPaper>
  )
}

interface EndgameTableProps {
  puzzle: string
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onSolved: () => void
  onNext: (() => void) | null
  onAgain: () => void
  onShelf: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

export function EndgameTable({ puzzle, settings, onSolved, onNext, onAgain, onShelf, ...rest }: EndgameTableProps) {
  const copy = useCopy()
  const [table, dispatch] = usePuzzle(puzzle, settings)
  const { game } = table
  const { hint, note } = useAnswers(puzzle, game)
  const { emote, react } = useEmotes(table)
  const choices = useMemo(() => ({ plays: legalMoves(game.hands[HUMAN], game.trick.lastCombo), passLooksBetter: false }), [game])
  const won = game.landlordWon === true

  useCues(table, settings, copy)
  const { sound } = settings
  useEffect(() => {
    if (sound) playCue('deal')
    // Only laying out the puzzle makes this sound, not switching sounds on.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])
  useEffect(() => {
    if (won) onSolved()
  }, [won, onSolved])

  return (
    <TableScreen
      table={table}
      settings={settings}
      nameOf={(seat) => nameOf(seat, settings, copy)}
      emote={emote}
      onEmote={react}
      onAct={(intent) => dispatch({ type: 'act', seat: HUMAN, intent, at: Date.now() })}
      onTakeBack={canTakeBack(table) ? () => dispatch({ type: 'take_back' }) : null}
      onLeave={onShelf}
      puzzle={{ openSeats: OPEN_SEATS, choices, note, onHint: hint }}
      {...rest}
    >
      <EndgameResult won={won} onNext={onNext} onAgain={onAgain} onShelf={onShelf} />
    </TableScreen>
  )
}
