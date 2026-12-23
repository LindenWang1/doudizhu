import { HandsClappingIcon, SmileyAngryIcon, SmileyIcon, SmileySadIcon, ThumbsUpIcon, type Icon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { isBomb, type GameState, type Seat, type SeatAction } from '../../engine'
import { HUMAN, type TableEvent } from '../../game/table'
import type { EmoteId } from '../../game/emotes'
import { useCopy } from '../../i18n'
import { Papercut } from '../art/Papercut'
import { StampMark } from '../art/StampMark'
import { CardBack, CardRow, PlayingCard } from '../cards/PlayingCard'
import { MOVE } from './motion'
import { LEFT, RIGHT } from './seatNames'

export const EMOTE_ICONS: Record<EmoteId, Icon> = {
  nice: ThumbsUpIcon,
  haha: SmileyIcon,
  oof: SmileySadIcon,
  grr: SmileyAngryIcon,
  bravo: HandsClappingIcon,
}

export interface Emote {
  key: number
  seat: Seat
  id: EmoteId
}

/** A reaction that pops up beside a seat and fades by itself. */
export function EmoteBubble({ emote, seat }: { emote: Emote | null; seat: Seat }) {
  const { emotes } = useCopy()
  if (emote?.seat !== seat) return null
  const Glyph = EMOTE_ICONS[emote.id]
  return (
    <motion.span
      key={emote.key}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: [0, 1, 1, 0], y: [8, 0, 0, -8] }}
      transition={{ duration: 2.6, times: [0, 0.08, 0.85, 1], ease: 'easeOut' }}
      className="pointer-events-none absolute -top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-card-face px-3 py-1 text-small font-medium whitespace-nowrap text-card-ink shadow-card"
    >
      <Glyph weight="duotone" className="text-lead" aria-hidden="true" />
      {emotes[emote.id]}
    </motion.span>
  )
}

export function RoleTag({ game, seat }: { game: GameState; seat: Seat }) {
  const { table } = useCopy()
  if (game.phase === 'call' || game.phase === 'grab') return null
  const isLandlord = game.bid.landlord === seat
  return (
    <span className={`text-caption font-medium ${isLandlord ? 'text-landlord' : 'text-peasant'}`}>
      {isLandlord ? table.landlord : table.farmer}
      {game.doubled[seat] && ' ×2'}
    </span>
  )
}

/** Points so far. The unit is dropped on small screens, where the row has no room to spare. */
export function Points({ score }: { score: string }) {
  const { table } = useCopy()
  return (
    <span className="numeric text-caption text-text-muted">
      {score} <span className="max-sm:sr-only short:sr-only">{table.points}</span>
    </span>
  )
}

export const FIGURES = { [RIGHT]: 'ox', [LEFT]: 'hare' } as const

interface OpponentProps {
  game: GameState
  seat: typeof RIGHT | typeof LEFT
  name: string
  score: string
  emote: Emote | null
  away: boolean
}

function Portrait({ game, seat }: Pick<OpponentProps, 'game' | 'seat'>) {
  const thinking = game.turn === seat && game.phase !== 'over'
  const isLandlord = game.phase !== 'call' && game.phase !== 'grab' && game.bid.landlord === seat
  return (
    <span className="relative row-span-2 block">
      <Papercut
        figure={FIGURES[seat]}
        className={`size-14 transition-[box-shadow] duration-200 max-[23rem]:size-12 sm:size-22 short:size-13 ${thinking ? 'shadow-landlord' : 'shadow-card'}`}
      />
      {isLandlord && (
        <motion.span
          initial={{ opacity: 0, scale: 1.6, rotate: -20 }}
          animate={{ opacity: 1, scale: 1, rotate: -8 }}
          transition={MOVE}
          className="absolute -right-2 -bottom-1 block"
        >
          <StampMark size={34} />
        </motion.span>
      )}
    </span>
  )
}

/** Someone else at the table: who they are, which side they're on and how many cards they hold. */
export function Opponent({ game, seat, name, score, emote, away }: OpponentProps) {
  const { table } = useCopy()
  const count = game.hands[seat].length
  const nearlyOut = count <= 2 && game.phase === 'play'
  const thinking = game.turn === seat && game.phase !== 'over'
  return (
    <section aria-label={name} className="relative grid shrink-0 grid-cols-[auto_auto] items-center gap-x-3 max-[23rem]:gap-x-2 sm:flex sm:w-36 sm:flex-col sm:gap-2 sm:text-center short:grid short:w-auto short:gap-x-3 short:gap-y-0 short:text-left">
      <EmoteBubble emote={emote} seat={seat} />
      <Portrait game={game} seat={seat} />
      <span className="flex min-w-0 flex-col">
        <span className="max-w-24 truncate font-display max-[23rem]:max-w-20 text-body font-bold sm:max-w-36" title={name}>
          {name}
          {thinking && <span className="sr-only">{table.thinking(name)}</span>}
        </span>
        <span className="flex gap-2 whitespace-nowrap sm:flex-col sm:gap-0 short:flex-row short:gap-2">
          <RoleTag game={game} seat={seat} />
          <Points score={score} />
          {away && <span className="text-caption font-medium text-accent-text">{table.away}</span>}
        </span>
      </span>
      <span className="flex flex-col items-start gap-1 sm:items-center short:items-start">
        <span className="hidden sm:block short:hidden">
          {count > 0 ? <CardBack /> : <span className="block h-20 w-14" />}
        </span>
        <span
          className={`numeric rounded-full px-2 text-caption whitespace-nowrap ${nearlyOut ? 'bg-accent font-medium text-on-accent' : 'bg-page/55 text-text'}`}
        >
          {table.cardsLeft(count)}
        </span>
      </span>
    </section>
  )
}

const ENTERS_FROM: Record<Seat, { x: number; y: number }> = { 0: { x: 0, y: 40 }, 1: { x: 90, y: 0 }, 2: { x: -90, y: 0 } }

function PlayedCards({ action, seat }: { action: Extract<SeatAction, { type: 'play' }>; seat: Seat }) {
  if (seat !== HUMAN) return <CardRow cards={action.combo.cards} />
  return (
    <span className="flex max-w-full min-w-0">
      {action.combo.cards.map((card) => (
        <motion.span
          key={card.id}
          layoutId={`card-${card.id}`}
          transition={MOVE}
          className="max-w-5 min-w-0 flex-[1_1_1.25rem] last:max-w-none last:flex-none sm:max-w-7"
        >
          <PlayingCard card={card} />
        </motion.span>
      ))}
    </span>
  )
}

interface SeatPlayProps {
  game: GameState
  seat: Seat
  className?: string
}

function ActionFace({ action, seat }: { action: SeatAction; seat: Seat }) {
  const copy = useCopy()
  if (action.type !== 'play') {
    return <span className="rounded-full bg-page/70 px-4 py-1.5 text-small font-medium text-text">{copy.acted[action.type]}</span>
  }
  return (
    <>
      <PlayedCards action={action} seat={seat} />
      <span className="rounded-full bg-page/70 px-2.5 text-caption text-text first-letter:uppercase cramped:hidden">
        {copy.comboNoArticle(action.combo)}
      </span>
    </>
  )
}

const actionKey = (action: SeatAction) =>
  action.type === 'play' ? action.combo.cards.map((card) => card.id).join() : action.type

const isBeaten = ({ trick }: GameState, seat: Seat, action: SeatAction) =>
  action.type === 'play' && trick.lastCombo !== null && trick.lastPlayer !== seat

/** What a seat last did, laid in front of it. Plays that have been beaten step back. */
export function SeatPlay({ game, seat, className = '' }: SeatPlayProps) {
  const action = game.seatActions[seat]
  return (
    <div className={`flex min-h-16 min-w-0 items-center sm:min-h-28 short:min-h-13 ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        {action && (
          <motion.div
            key={actionKey(action)}
            initial={seat === HUMAN ? false : { opacity: 0, ...ENTERS_FROM[seat] }}
            animate={{ opacity: isBeaten(game, seat, action) ? 0.5 : 1, x: 0, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={MOVE}
            className="flex max-w-full min-w-0 flex-col items-center gap-1.5"
          >
            <ActionFace action={action} seat={seat} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Brushed across the cloth when a bomb or the rocket lands. */
export function Moment({ event }: { event: TableEvent | null }) {
  const { moments } = useCopy()
  const action = event?.action
  if (action?.type !== 'play' || !isBomb(action.combo)) return null
  const rocket = action.combo.kind === 'rocket'
  return (
    <div key={event!.id} aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-hidden pb-[34dvh]">
      <motion.span
        initial={{ opacity: 0.9, scale: 0.2 }}
        animate={{ opacity: 0, scale: rocket ? 3.4 : 2.4 }}
        transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }}
        className="absolute inset-0 m-auto size-72 rounded-full shadow-[0_0_0_14px_var(--wheat-400),0_0_90px_20px_var(--vermilion-500)]"
      />
      <motion.span
        initial={{ opacity: 0, scale: 1.7, rotate: -10 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [1.7, 1, 1, 1.04], rotate: -6 }}
        transition={{ duration: 1.5, times: [0, 0.14, 0.75, 1], ease: 'easeOut' }}
        className="flex flex-col items-center text-wheat [text-shadow:0_6px_30px_oklch(0_0_0/0.7)]"
      >
        <span className="font-brush text-display leading-none">{rocket ? '火箭' : '炸弹'}</span>
        <span className="font-display text-heading font-bold">{moments[rocket ? 'rocket' : 'bomb']}</span>
      </motion.span>
    </div>
  )
}
