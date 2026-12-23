import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { partnerOf, SEATS, type Difficulty, type GameState, type Seat } from '../../engine'
import { HUMAN } from '../../game/table'
import { useCopy, type Copy } from '../../i18n'
import { StampMark } from '../art/StampMark'
import { CardRow } from '../cards/PlayingCard'
import { Button } from '../kit/Button'
import { Choice } from '../kit/Choice'
import { MOVE } from './motion'

/** Everything that raised the stake, in the order it happened. */
function stakeReasons(game: GameState, { result }: Copy): string[] {
  const doubles = game.doubled.filter(Boolean).length
  return [
    game.grabCount > 0 && result.grabs(game.grabCount),
    doubles > 0 && result.doubles(doubles),
    game.bombsPlayed > 0 && result.bombs(game.bombsPlayed),
    game.spring !== 'none' && result[game.spring],
  ].filter((reason) => reason !== false)
}

/** How it went, told from your side of the table. */
function summaryOf(game: GameState, nameOf: (seat: Seat) => string, { result }: Copy): string {
  const won = game.scores[HUMAN] > 0
  const partner = partnerOf(game, HUMAN)
  if (partner === null) return won ? result.wonAlone : result.lostAlone
  return won ? result.wonTogether(nameOf(partner)) : result.lostTogether(nameOf(game.bid.landlord!))
}

/** The last play for whoever went out, and what everyone else was left holding. */
function LastCards({ game, seat }: { game: GameState; seat: Seat }) {
  const { result } = useCopy()
  const action = game.seatActions[seat]
  const wentOut = game.hands[seat].length === 0
  const cards = wentOut && action?.type === 'play' ? action.combo.cards : game.hands[seat]
  return (
    <span className="col-span-2 flex min-w-0 items-center gap-3">
      {wentOut && <span className="shrink-0 text-caption text-text-muted short:sr-only">{result.wentOutWith}</span>}
      <CardRow cards={cards} size="xs" />
    </span>
  )
}

function SeatRow({ game, seat, name }: { game: GameState; seat: Seat; name: string }) {
  const { table, signed } = useCopy()
  const isLandlord = game.bid.landlord === seat
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-2 short:py-1">
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="truncate text-body font-semibold">{name}</span>
        <span className={`text-caption font-medium ${isLandlord ? 'text-landlord' : 'text-peasant'}`}>
          {isLandlord ? table.landlord : table.farmer}
        </span>
      </span>
      <span className="numeric text-lead font-semibold">{signed(game.scores[seat])}</span>
      <LastCards game={game} seat={seat} />
    </li>
  )
}

interface ResultPanelProps {
  game: GameState
  nameOf: (seat: Seat) => string
  /** Text to share, for the daily deal only. */
  shareText: string | null
  onNext: () => void
  onLeave: () => void
  /** Only in practice, where the same cards can be dealt again. */
  onSame?: () => void
  /** Only in practice, where you choose who you play. */
  level?: { value: Difficulty; onChange: (level: Difficulty) => void }
  /** Who the next hand is waiting for, once you have asked for it. */
  waiting?: string | null
}

function ShareButton({ text }: { text: string }) {
  const { result } = useCopy()
  const [copied, setCopied] = useState(false)
  const share = () => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))
  return (
    <Button onClick={share}>
      {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      <span role="status">{copied ? result.shared : result.share}</span>
    </Button>
  )
}

const levelOptions = ({ levels }: Copy) =>
  (['easy', 'normal', 'hard'] as const).map((value) => ({ value, label: levels[value] }))

/** The hand settled up on a sheet of deed paper, stamped by whichever side won. */
export function ResultPanel({ game, nameOf, shareText, onNext, onLeave, onSame, level, waiting }: ResultPanelProps) {
  const copy = useCopy()
  const { result, table, actions } = copy
  const next = useRef<HTMLButtonElement>(null)
  const won = game.scores[HUMAN] > 0

  useEffect(() => next.current?.focus({ preventScroll: true }), [])

  return (
    <div className="absolute inset-0 z-40 grid place-items-center overflow-y-auto bg-page/45 p-4 short:p-2">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-title"
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ ...MOVE, delay: 0.9 }}
        className="theme-deed relative w-full max-w-md rounded-card p-6 shadow-panel sm:p-8 short:max-w-2xl short:p-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="result-title" className="text-title font-extrabold">
              {won ? result.won : result.lost}
            </h2>
            <p className="mt-1 text-body text-text-muted">{summaryOf(game, nameOf, copy)}</p>
          </div>
          <motion.span
            initial={{ opacity: 0, scale: 1.8, rotate: 14 }}
            animate={{ opacity: 1, scale: 1, rotate: 7 }}
            transition={{ ...MOVE, duration: 0.3, delay: 1.45 }}
            className="block [--color-on-accent:var(--deed-100)]"
          >
            <StampMark characters={game.landlordWon ? '地主' : '农民'} size={84} className="text-stamp" />
          </motion.span>
        </div>
        <ul className="mt-4 short:mt-1 short:grid short:grid-cols-3 short:gap-4">
          {SEATS.map((seat) => (
            <SeatRow key={seat} game={game} seat={seat} name={nameOf(seat)} />
          ))}
        </ul>
        <p className="mt-3 text-small text-text-muted short:mt-0">
          <span className="font-medium text-text">
            {table.stake} {table.stakeTimes(game.multiplier)}
          </span>
          {stakeReasons(game, copy).map((reason) => `, ${reason}`)}
        </p>
        {level && (
          <div className="mt-5 [--color-surface-hover:var(--deed-50)] short:hidden">
            <Choice label={result.nextLevel} options={levelOptions(copy)} {...level} />
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-2 short:mt-2">
          <Button ref={next} variant="primary" disabled={Boolean(waiting)} onClick={onNext}>
            {result.again}
          </Button>
          {onSame && <Button onClick={onSame}>{result.same}</Button>}
          {shareText && <ShareButton text={shareText} />}
          <Button variant="ghost" onClick={onLeave}>
            {actions.leave}
          </Button>
          <p role="status" className="self-center text-small text-text-muted">
            {waiting}
          </p>
        </div>
      </motion.section>
    </div>
  )
}
