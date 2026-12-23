import { useAnimate, useReducedMotionConfig } from 'motion/react'
import { useEffect } from 'react'
import type { GameState } from '../../../engine'
import { momentOf, type Moment } from '../../../game/moments'
import type { TableEvent } from '../../../game/table'

/** How far the table jumps, and when the blow lands. */
const BLOWS: Partial<Record<Moment, { distance: number; delay: number }>> = {
  bomb: { distance: 9, delay: 0 },
  rocket: { distance: 13, delay: 0.42 },
}

/** Knocks the table when a bomb or the rocket lands on it. */
export function useShake(game: GameState, event: TableEvent | null) {
  const [table, animate] = useAnimate<HTMLElement>()
  const still = useReducedMotionConfig()
  const moment = momentOf(game, event)
  const eventId = event?.id

  useEffect(() => {
    const blow = moment && BLOWS[moment]
    if (!blow || still) return
    const { distance, delay } = blow
    const knock = animate(
      table.current,
      { x: [0, -distance, distance * 0.8, -distance * 0.5, distance * 0.25, 0], y: [0, distance * 0.6, -distance * 0.5, distance * 0.3, 0, 0] },
      { duration: 0.5, delay, ease: 'easeOut' },
    )
    return () => knock.complete()
  }, [eventId, moment, still, animate, table])

  return table
}
