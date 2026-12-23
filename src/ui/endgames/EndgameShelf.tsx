import { ALL_ENDGAMES, ENDGAME_LEVELS, ENDGAMES } from '../../game/endgames'
import { useCopy } from '../../i18n'
import { EveningPage } from '../EveningPage'
import { StampMark } from '../art/StampMark'

interface PuzzleCardProps {
  number: number
  solved: boolean
  onOpen: () => void
}

/** A numbered card. Solving its puzzle stamps it. */
function PuzzleCard({ number, solved, onOpen }: PuzzleCardProps) {
  const { endgames } = useCopy()
  return (
    <button
      type="button"
      aria-label={endgames.open(number, solved)}
      onClick={onOpen}
      className="relative flex aspect-[5/7] w-full items-start rounded-card bg-card-face p-2 font-display text-heading font-bold text-card-ink shadow-card transition-[translate,scale] duration-150 ease-out active:scale-[0.96] motion-safe:hover:-translate-y-1"
    >
      {number}
      {solved && (
        <span className="absolute right-1.5 bottom-1.5 -rotate-6 [--color-on-accent:var(--deed-50)]">
          <StampMark characters="解" size={40} className="text-stamp" />
        </span>
      )}
    </button>
  )
}

interface EndgameShelfProps {
  solved: string[]
  onOpen: (puzzle: string) => void
  onBack: () => void
}

/** Every puzzle, laid out by how hard it is. */
export function EndgameShelf({ solved, onOpen, onBack }: EndgameShelfProps) {
  const { endgames, levels } = useCopy()
  return (
    <EveningPage onBack={onBack}>
      <h1 className="text-title font-extrabold">{endgames.title}</h1>
      <p className="mt-3 max-w-xl text-lead text-text-muted short:text-body">{endgames.pitch}</p>
      <p className="mt-2 text-body font-medium text-accent-text">{endgames.progress(solved.length, ALL_ENDGAMES.length)}</p>
      {ENDGAME_LEVELS.map((level) => (
        <section key={level} className="mt-8">
          <h2 className="text-lead font-bold">{levels[level]}</h2>
          <ul className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-8">
            {ENDGAMES[level].map((puzzle) => (
              <li key={puzzle}>
                <PuzzleCard number={ALL_ENDGAMES.indexOf(puzzle) + 1} solved={solved.includes(puzzle)} onOpen={() => onOpen(puzzle)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </EveningPage>
  )
}
