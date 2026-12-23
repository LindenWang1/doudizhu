import { useCallback, useState } from 'react'
import { ALL_ENDGAMES, loadSolved, saveSolved } from '../../game/endgames'
import type { Settings } from '../../game/settings'
import { EndgameShelf } from './EndgameShelf'
import { EndgameTable } from './EndgameTable'

interface EndgameScreenProps {
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onHome: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

/** Puzzles you have solved, kept between visits. */
function useSolved() {
  const [solved, setSolved] = useState(loadSolved)
  const markSolved = useCallback((puzzle: string) => {
    setSolved((current) => {
      if (current.includes(puzzle)) return current
      const next = [...current, puzzle]
      saveSolved(next)
      return next
    })
  }, [])
  return [solved, markSolved] as const
}

/** The next puzzle still waiting to be solved, looking past the end and round to the start. */
function nextUnsolved(after: string, solved: string[]): string | null {
  const from = ALL_ENDGAMES.indexOf(after) + 1
  return [...ALL_ENDGAMES.slice(from), ...ALL_ENDGAMES.slice(0, from)].find((puzzle) => puzzle !== after && !solved.includes(puzzle)) ?? null
}

export function EndgameScreen({ onHome, ...rest }: EndgameScreenProps) {
  const [solved, markSolved] = useSolved()
  const [sitting, setSitting] = useState<{ puzzle: string; attempt: number } | null>(null)
  const puzzle = sitting?.puzzle
  const onSolved = useCallback(() => puzzle && markSolved(puzzle), [puzzle, markSolved])
  const open = (next: string) => setSitting({ puzzle: next, attempt: (sitting?.attempt ?? 0) + 1 })

  if (!sitting) return <EndgameShelf solved={solved} onOpen={open} onBack={onHome} />
  const next = nextUnsolved(sitting.puzzle, solved)
  return (
    <EndgameTable
      key={sitting.attempt}
      puzzle={sitting.puzzle}
      onSolved={onSolved}
      onNext={next === null ? null : () => open(next)}
      onAgain={() => open(sitting.puzzle)}
      onShelf={() => setSitting(null)}
      {...rest}
    />
  )
}
