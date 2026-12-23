import { motion } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Card } from '../../engine'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { HandState } from '../../hooks/useHand'
import { useCopy } from '../../i18n'
import { PlayingCard } from '../cards/PlayingCard'
import { MOVE } from './motion'

const PER_ROW = 10
const NARROW = '(max-width: 639px) and (min-height: 521px)'

interface Slot {
  card: Card
  startsGroup: boolean
}

function slotsOf(groups: Card[][]): Slot[] {
  return groups.flatMap((group, groupIndex) =>
    group.map((card, index) => ({ card, startsGroup: groupIndex > 0 && index === 0 })),
  )
}

function rowsOf(slots: Slot[], narrow: boolean): Slot[][] {
  if (!narrow || slots.length <= PER_ROW) return [slots]
  const half = Math.ceil(slots.length / 2)
  return [slots.slice(0, half), slots.slice(half)]
}

const cardIdAt = (x: number, y: number): number | null => {
  const button = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-card]')
  return button ? Number(button.dataset.card) : null
}

interface Sweep {
  from: number
  /** Sweeping from a picked card puts cards back; from any other it picks them up. */
  adding: boolean
  before: number[]
}

/** Press and drag across cards to pick a run of them, or tap one at a time. */
function useSweep(order: number[], hand: HandState, enabled: boolean) {
  const sweep = useRef<Sweep | null>(null)
  const swept = useRef(false)

  function start(event: PointerEvent) {
    swept.current = false
    const from = cardIdAt(event.clientX, event.clientY)
    if (!enabled || from === null || event.button !== 0) return
    sweep.current = { from, adding: !hand.picked.has(from), before: [...hand.picked] }
  }

  function move(event: PointerEvent) {
    const current = sweep.current
    const to = current && cardIdAt(event.clientX, event.clientY)
    if (!current || to === null || (to === current.from && !swept.current)) return
    swept.current = true
    const [low, high] = [order.indexOf(current.from), order.indexOf(to)].sort((a, b) => a - b)
    const run = order.slice(low, high + 1)
    hand.pick(current.adding ? [...current.before, ...run] : current.before.filter((id) => !run.includes(id)))
  }

  const end = () => {
    sweep.current = null
  }

  return {
    swept,
    handlers: { onPointerDown: start, onPointerMove: move, onPointerUp: end, onPointerCancel: end, onPointerLeave: end },
  }
}

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }

interface HandProps {
  hand: HandState
  yourTurn: boolean
  dragSelect: boolean
  /** Tapping a card, which may lift the whole play it belongs to. */
  onTap: (id: number) => void
}

export function Hand({ hand, yourTurn, dragSelect, onTap }: HandProps) {
  const { table, card: cardName } = useCopy()
  const narrow = useMediaQuery(NARROW)
  const [focusedId, setFocusedId] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null)

  const slots = slotsOf(hand.groups)
  const order = slots.map(({ card }) => card.id)
  const { swept, handlers } = useSweep(order, hand, dragSelect)
  const tabStop = focusedId !== null && order.includes(focusedId) ? focusedId : order[0]

  const focusCard = (id: number) => root.current?.querySelector<HTMLElement>(`[data-card="${id}"]`)?.focus({ preventScroll: true })

  // Playing a card or pressing Pass removes whatever had focus, so keyboard players would be sent back to the top of the page.
  const catchLostFocus = useEffectEvent(() => {
    if (document.activeElement === document.body && order.length > 0) focusCard(tabStop)
  })
  useEffect(() => catchLostFocus(), [order.length, yourTurn])

  function toggle(id: number, fromPointer: boolean) {
    if (fromPointer && swept.current) return
    onTap(id)
  }

  function moveFocus(event: KeyboardEvent) {
    const step = ARROWS[event.key]
    const next = step && order[order.indexOf(tabStop) + step]
    if (next === undefined || !step) return
    event.preventDefault()
    focusCard(next)
  }

  return (
    <div
      ref={root}
      role="group"
      aria-label={table.hand}
      className="flex w-full touch-none flex-col items-center pt-5 select-none portrait-phone:gap-1 short:pt-4"
      onKeyDown={moveFocus}
      {...handlers}
    >
      {rowsOf(slots, narrow).map((row, rowIndex) => (
        <div key={rowIndex} className={`flex w-full justify-center px-2 ${rowIndex > 0 ? '-mt-6 cramped:-mt-9' : ''}`}>
          {row.map(({ card, startsGroup }, index) => (
            <motion.button
              key={card.id}
              type="button"
              layout="position"
              initial={{ opacity: 0, y: 48 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...MOVE, opacity: { duration: 0.2, delay: index * 0.02 }, y: { ...MOVE, delay: index * 0.02 } }}
              data-card={card.id}
              tabIndex={card.id === tabStop ? 0 : -1}
              aria-pressed={hand.picked.has(card.id)}
              aria-label={cardName(card)}
              onFocus={() => setFocusedId(card.id)}
              onClick={(event) => toggle(card.id, event.detail > 0)}
              className={`group/card flex max-w-9 min-w-0 flex-[1_1_2.25rem] justify-start rounded-card outline-none last:max-w-none last:flex-none sm:max-w-11 sm:flex-[1_1_2.75rem] lg:max-w-14 lg:flex-[1_1_3.5rem] ${startsGroup ? 'ml-4 sm:ml-7' : ''}`}
            >
              <motion.span layoutId={`card-${card.id}`} transition={MOVE} className="block shrink-0">
                <PlayingCard
                  card={card}
                  size="hand"
                  covered={index < row.length - 1}
                  className={`transition-[translate,box-shadow] duration-150 ease-out group-focus-visible/card:outline-3 group-focus-visible/card:-outline-offset-4 group-focus-visible/card:outline-card-ink ${
                    hand.picked.has(card.id) ? '-translate-y-4 shadow-card-lifted' : 'shadow-card can-hover:group-hover/card:-translate-y-1.5'
                  }`}
                />
              </motion.span>
            </motion.button>
          ))}
        </div>
      ))}
    </div>
  )
}
