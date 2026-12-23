import { BookOpenIcon, GearSixIcon, HouseIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { BIG_JOKER, createDeck, SMALL_JOKER, rankLabel, type GameState } from '../../engine'
import { HUMAN } from '../../game/table'
import { useCopy } from '../../i18n'
import { CardBack, PlayingCard } from '../cards/PlayingCard'
import { IconButton } from '../kit/Button'
import { MOVE } from './motion'

function Kitty({ game }: { game: GameState }) {
  const { table, card } = useCopy()
  const shown = game.phase !== 'call' && game.phase !== 'grab'
  const label = shown ? `${table.kitty}: ${game.kitty.map(card).join(', ')}` : table.kittyHidden
  return (
    <div role="img" aria-label={label} className="flex gap-1 [perspective:600px]">
      {game.kitty.map((kittyCard, index) => (
        <motion.span
          key={index}
          initial={false}
          animate={{ rotateY: shown ? 0 : 180 }}
          transition={{ ...MOVE, delay: index * 0.08 }}
          className="relative block [transform-style:preserve-3d]"
        >
          <span className="block [backface-visibility:hidden]">
            <PlayingCard card={kittyCard} size="xs" />
          </span>
          <span className="absolute inset-0 [transform:rotateY(180deg)] [backface-visibility:hidden]">
            <CardBack size="xs" />
          </span>
        </motion.span>
      ))}
    </div>
  )
}

const RANKS = [BIG_JOKER, SMALL_JOKER, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]
const COUNTER_LABELS: Record<number, string> = { [BIG_JOKER]: '大', [SMALL_JOKER]: '小' }

function unseenCounts(game: GameState): Map<number, number> {
  const seen = new Set([...game.playedPile, ...game.hands[HUMAN]].map((card) => card.id))
  const counts = new Map<number, number>(RANKS.map((rank) => [rank, 0]))
  for (const card of createDeck()) if (!seen.has(card.id)) counts.set(card.rank, counts.get(card.rank)! + 1)
  return counts
}

const nameOfRank = (rank: number, joker: (rank: number) => string) => (rank >= SMALL_JOKER ? joker(rank) : rankLabel(rank))

/** How many of each rank are still out there, in other hands. */
export function CardCounter({ game }: { game: GameState }) {
  const { table, card } = useCopy()
  const counts = unseenCounts(game)
  const joker = (rank: number) => card({ id: 0, rank, suit: 'J' })
  return (
    <ul aria-label={table.unseen} title={table.unseen} className="mx-auto flex w-full max-w-md rounded-control bg-page/55 py-1 shadow-ring">
      {RANKS.map((rank) => {
        const count = counts.get(rank)!
        return (
          <li key={rank} className="flex min-w-0 flex-1 flex-col items-center text-caption leading-tight">
            <span className="sr-only">{table.unseenRank(nameOfRank(rank, joker), count)}</span>
            <span aria-hidden="true" className={rank >= SMALL_JOKER ? 'font-brush' : 'font-display font-bold'}>
              {COUNTER_LABELS[rank] ?? rankLabel(rank)}
            </span>
            <span
              aria-hidden="true"
              className={`numeric ${count === 0 ? 'text-text-faint' : count === 4 ? 'font-semibold text-accent-text' : 'text-text-muted'}`}
            >
              {count}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

interface TopBarProps {
  game: GameState
  showCounter: boolean
  onLeave: () => void
  onRules: () => void
  onSettings: () => void
}

export function TopBar({ game, showCounter, onLeave, onRules, onSettings }: TopBarProps) {
  const { table, actions } = useCopy()
  return (
    <header className="relative z-10 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-2 pt-2 sm:px-4 lg:grid-cols-[1fr_minmax(0,28rem)_1fr] short:grid-cols-[1fr_minmax(0,22rem)_1fr]">
      <div className="flex items-center gap-3">
        <IconButton label={table.home} onClick={onLeave}>
          <HouseIcon />
        </IconButton>
        <Kitty game={game} />
        <p className="flex flex-col leading-none">
          <span className="text-caption text-text-muted">{table.stake}</span>
          <motion.span
            key={game.multiplier}
            initial={{ scale: 1.5 }}
            animate={{ scale: 1 }}
            transition={MOVE}
            className="origin-left font-display text-heading font-bold text-accent-text"
          >
            {table.stakeTimes(game.multiplier)}
          </motion.span>
        </p>
      </div>
      {showCounter && (
        <div className="col-span-2 row-start-2 max-sm:cramped:group-has-data-tip/table:hidden lg:col-span-1 lg:col-start-2 lg:row-start-1 short:col-span-1 short:col-start-2 short:row-start-1">
          <CardCounter game={game} />
        </div>
      )}
      <div className="col-start-2 row-start-1 flex justify-end lg:col-start-3 short:col-start-3">
        <IconButton label={actions.rules} onClick={onRules}>
          <BookOpenIcon />
        </IconButton>
        <IconButton label={actions.settings} onClick={onSettings}>
          <GearSixIcon />
        </IconButton>
      </div>
    </header>
  )
}
