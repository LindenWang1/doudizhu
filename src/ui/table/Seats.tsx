import { HandsClappingIcon, SmileyAngryIcon, SmileyIcon, SmileySadIcon, ThumbsUpIcon, type Icon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import type { Card, GameState, Seat, SeatAction } from '../../engine'
import { HUMAN } from '../../game/table'
import { moodOf, type Mood } from '../../game/moods'
import type { EmoteId } from '../../game/emotes'
import { useCopy } from '../../i18n'
import { Papercut, type Figure, type Role } from '../art/Papercut'
import { CardBack, overlapFor, PlayingCard } from '../cards/PlayingCard'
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

export const FIGURES: Record<Seat, Figure> = { [HUMAN]: 'tiger', [RIGHT]: 'ox', [LEFT]: 'hare' }

interface OpponentProps {
  game: GameState
  seat: typeof RIGHT | typeof LEFT
  name: string
  score: string
  emote: Emote | null
  away: boolean
  className?: string
}

const roleOf = ({ phase, bid }: GameState, seat: Seat): Role | null => {
  if (phase === 'call' || phase === 'grab') return null
  return bid.landlord === seat ? 'landlord' : 'farmer'
}

/** How the head moves as a mood takes hold. */
const GESTURES: Record<Mood, { rotate?: number[]; y?: number[]; x?: number[] }> = {
  calm: {},
  happy: { y: [0, -7, 0, -4, 0], rotate: [0, -4, 3, 0] },
  worried: { x: [0, -3, 3, -2, 0], y: [0, 2, 0] },
  angry: { rotate: [0, -7, 7, -5, 4, 0] },
  sad: { rotate: [0, 7], y: [0, 3] },
}

interface PortraitProps {
  game: GameState
  seat: Seat
  emote: Emote | null
  className: string
}

/** A face at the table. It wears its side's hat, lights up on its turn and reacts to what happens. */
export function Portrait({ game, seat, emote, className }: PortraitProps) {
  const thinking = game.turn === seat && game.phase !== 'over'
  const mood = moodOf(game, seat, emote?.seat === seat ? emote.id : null)
  return (
    <motion.span key={mood} initial={false} animate={GESTURES[mood]} transition={{ duration: 0.6, ease: 'easeOut' }} className="block shrink-0">
      <Papercut
        figure={FIGURES[seat]}
        mood={mood}
        role={roleOf(game, seat)}
        className={`transition-[box-shadow] duration-200 ${thinking ? 'shadow-landlord' : 'shadow-card'} ${className}`}
      />
    </motion.span>
  )
}

/** Someone else at the table: who they are, which side they're on and how many cards they hold. */
export function Opponent({ game, seat, name, score, emote, away, className = '' }: OpponentProps) {
  const { table } = useCopy()
  const count = game.hands[seat].length
  const nearlyOut = count > 0 && count <= 2 && game.phase === 'play'
  const thinking = game.turn === seat && game.phase !== 'over'
  return (
    <section aria-label={name} className={`relative grid shrink-0 grid-cols-[auto_auto] content-start items-center justify-start gap-x-3 max-[23rem]:gap-x-2 sm:flex sm:w-36 sm:flex-col sm:justify-center sm:gap-2 sm:self-center sm:text-center short:grid short:w-auto short:justify-start short:gap-x-3 short:gap-y-0 short:self-start short:text-left ${className}`}>
      <EmoteBubble emote={emote} seat={seat} />
      <span className="row-span-2 block">
        <Portrait game={game} seat={seat} emote={emote} className="size-14 max-[23rem]:size-12 sm:size-24 short:size-13" />
      </span>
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

/** Plays are thrown in from their seat and land at a slight angle. */
const THROWN: Record<Seat, { x: number; y: number; rotate: number }> = {
  [HUMAN]: { x: 0, y: 60, rotate: 0 },
  [RIGHT]: { x: 220, y: -20, rotate: 1.5 },
  [LEFT]: { x: -220, y: -20, rotate: -1.5 },
}

/** Cards from across the table slide out from under each other as they land. */
function LandingCards({ cards }: { cards: Card[] }) {
  return (
    <span className="flex max-w-full min-w-0">
      {cards.map((card, index) => (
        <motion.span
          key={card.id}
          initial={{ x: index * -14, y: -10, rotate: -5 }}
          animate={{ x: 0, y: 0, rotate: 0 }}
          transition={{ ...MOVE, delay: Math.min(index * 0.03, 0.3) }}
          className={overlapFor('trick')}
        >
          <PlayingCard card={card} size="trick" covered={index < cards.length - 1} />
        </motion.span>
      ))}
    </span>
  )
}

function PlayedCards({ action, seat }: { action: Extract<SeatAction, { type: 'play' }>; seat: Seat }) {
  if (seat !== HUMAN) return <LandingCards cards={action.combo.cards} />
  return (
    <span className="flex max-w-full min-w-0">
      {action.combo.cards.map((card, index, { length }) => (
        <motion.span key={card.id} layoutId={`card-${card.id}`} transition={MOVE} className={overlapFor('trick')}>
          <PlayingCard card={card} size="trick" covered={index < length - 1} />
        </motion.span>
      ))}
    </span>
  )
}

function ActionFace({ action, seat }: { action: SeatAction; seat: Seat }) {
  const copy = useCopy()
  if (action.type !== 'play') {
    return <span className="rounded-full bg-page/70 px-4 py-1.5 text-small font-medium text-text max-sm:cramped:py-0.5">{copy.acted[action.type]}</span>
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

/** Cards meet in the middle. Words like "Pass" stay beside whoever said them. */
const PLACES: Record<Seat, { cards: string; words: string }> = {
  [LEFT]: {
    cards: 'justify-end portrait-phone:justify-start short:justify-start',
    words: 'justify-start',
  },
  [RIGHT]: {
    cards: 'justify-start portrait-phone:justify-end short:justify-end',
    words: 'justify-end',
  },
  [HUMAN]: { cards: 'justify-center', words: 'justify-center' },
}

function SeatPlay({ game, seat, className = '' }: { game: GameState; seat: Seat; className?: string }) {
  const action = game.seatActions[seat]
  const place = PLACES[seat][action?.type === 'play' ? 'cards' : 'words']
  const { rotate, ...from } = THROWN[seat]
  return (
    <div className={`flex min-w-0 items-center ${place} ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        {action && (
          <motion.div
            key={actionKey(action)}
            initial={seat === HUMAN ? false : { opacity: 0, rotate: rotate * 6, ...from }}
            animate={{ opacity: isBeaten(game, seat, action) ? 0.5 : 1, x: 0, y: 0, rotate }}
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

/** The middle of the table, where everyone's last play lands. Beaten plays step back. */
export function Trick({ game, notice, className }: { game: GameState; notice: string | null; className: string }) {
  return (
    <div className={`trick min-h-0 min-w-0 ${className}`}>
      <div className="relative grid h-full grid-cols-[repeat(2,minmax(0,1fr))] content-center gap-x-8 gap-y-5 portrait-phone:grid-cols-[minmax(0,1fr)] portrait-phone:content-evenly portrait-phone:gap-y-1 short:grid-cols-[repeat(3,minmax(0,1fr))] short:gap-x-3">
        <SeatPlay game={game} seat={LEFT} />
        <SeatPlay game={game} seat={RIGHT} className="short:order-3" />
        <SeatPlay game={game} seat={HUMAN} className="col-span-2 min-h-(--trick-card) portrait-phone:col-span-1 portrait-phone:min-h-0 short:order-2 short:col-span-1" />
        {notice && (
          <p className="absolute inset-0 m-auto h-fit w-fit max-w-full rounded-control bg-card-face px-5 py-3 text-center text-body font-medium text-card-ink shadow-panel">
            {notice}
          </p>
        )}
      </div>
    </div>
  )
}
