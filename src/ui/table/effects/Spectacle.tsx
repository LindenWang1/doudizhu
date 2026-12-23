import { motion, useReducedMotionConfig } from 'motion/react'
import type { GameState } from '../../../engine'
import { momentOf, youWon, type Moment } from '../../../game/moments'
import type { TableEvent } from '../../../game/table'
import { useCopy } from '../../../i18n'
import { ScrapCanvas } from './ScrapCanvas'
import type { Show } from './scraps'

const BRUSHED: Record<Moment, string> = { rocket: '火箭', bomb: '炸弹', plane: '飞机', spring: '春天' }
const SHOWS: Partial<Record<Moment, Show>> = { rocket: 'rocket', bomb: 'bomb', spring: 'spring' }

/** The moment's name, brushed across the cloth and gone again. */
function BrushedName({ moment }: { moment: Moment }) {
  const { moments } = useCopy()
  return (
    <motion.span
      initial={{ opacity: 0, scale: 1.7, rotate: -10 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [1.7, 1, 1, 1.04], rotate: -6 }}
      transition={{ duration: 1.5, times: [0, 0.14, 0.75, 1], ease: 'easeOut' }}
      className="relative flex flex-col items-center text-wheat [text-shadow:0_6px_30px_oklch(0_0_0/0.8)]"
    >
      <span className="font-brush text-display leading-none">{BRUSHED[moment]}</span>
      <span className="font-display text-heading font-bold">{moments[moment]}</span>
    </motion.span>
  )
}

/** The light of a blast, thrown across the whole table for an instant. */
function Flash() {
  return (
    <motion.span
      initial={{ opacity: 0.75 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      className="blast-light absolute inset-0"
    />
  )
}

function ShockRing() {
  return (
    <motion.span
      initial={{ opacity: 0.9, scale: 0.2 }}
      animate={{ opacity: 0, scale: 2.6 }}
      transition={{ duration: 0.8, ease: [0.2, 0, 0, 1] }}
      className="absolute inset-0 m-auto size-72 rounded-full shadow-[0_0_0_14px_var(--wheat-400),0_0_90px_20px_var(--vermilion-500)]"
    />
  )
}

/** The rocket's climb, before it opens over the village. */
function RocketTrail() {
  return (
    <motion.span
      initial={{ opacity: 1, y: '70dvh', scaleY: 0.6 }}
      animate={{ opacity: [1, 1, 0], y: '14dvh', scaleY: 1.4 }}
      transition={{ duration: 0.45, ease: 'easeIn' }}
      className="rocket-trail absolute top-0 left-1/2 h-48 w-2 -translate-x-1/2 rounded-full"
    />
  )
}

/** A folded paper plane that crosses the table from one side to the other. */
function PaperPlane() {
  return (
    <motion.svg
      viewBox="0 0 120 80"
      initial={{ x: '-20vw', y: '46dvh', rotate: -4 }}
      animate={{ x: '110vw', y: ['46dvh', '30dvh', '10dvh'], rotate: [-4, -14, -8] }}
      transition={{ duration: 1.35, ease: 'easeInOut' }}
      className="absolute top-0 left-0 w-44 drop-shadow-[0_24px_18px_oklch(0_0_0/0.45)] sm:w-64"
    >
      <path d="M0 26 L120 4 L44 44 Z" fill="var(--deed-50)" />
      <path d="M120 4 L44 44 L52 76 Z" fill="var(--vermilion-600)" />
      <path d="M44 44 L52 76 L66 54 Z" fill="var(--vermilion-500)" />
      <path d="M120 4 L58 50 L88 66 Z" fill="var(--deed-200)" />
    </motion.svg>
  )
}

function Scenes({ moment }: { moment: Moment }) {
  const show = SHOWS[moment]
  return (
    <>
      {(moment === 'bomb' || moment === 'rocket') && <Flash />}
      {moment === 'bomb' && <ShockRing />}
      {moment === 'rocket' && <RocketTrail />}
      {moment === 'plane' && <PaperPlane />}
      {show && <ScrapCanvas show={show} />}
    </>
  )
}

/** The show for a big play or a win. With less movement asked for, only the name appears. */
export function Spectacle({ game, event }: { game: GameState; event: TableEvent | null }) {
  const still = useReducedMotionConfig()
  const moment = momentOf(game, event)
  const won = youWon(game) && moment !== 'spring'
  if (!event || (!moment && !won)) return null
  return (
    <div key={event.id} aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {!still && won && <ScrapCanvas show="win" />}
      {moment && (
        <div className="absolute inset-0 grid place-items-center overflow-hidden pb-[50dvh]">
          {!still && <Scenes moment={moment} />}
          <BrushedName moment={moment} />
        </div>
      )}
    </div>
  )
}
