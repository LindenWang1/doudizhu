import { useEffect, useState } from 'react'
import { useCopy } from '../../i18n'

const HURRY = 10

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000))

/** Counts down the turn. Screen readers hear it once, when time is getting short. */
export function TurnClock({ endsAt, yours }: { endsAt: number; yours: boolean }) {
  const { online } = useCopy()
  const [seconds, setSeconds] = useState(() => secondsUntil(endsAt))
  useEffect(() => {
    const ticking = setInterval(() => setSeconds(secondsUntil(endsAt)), 250)
    return () => clearInterval(ticking)
  }, [endsAt])
  const hurry = yours && seconds <= HURRY
  return (
    <>
      <span aria-hidden="true" className={`numeric ml-2 ${hurry ? 'font-semibold text-accent-text' : 'text-text-muted'}`}>
        {online.seconds(seconds)}
      </span>
      <span role="status" className="sr-only">
        {hurry && online.secondsLeft(HURRY)}
      </span>
    </>
  )
}
