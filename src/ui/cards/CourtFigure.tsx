import type { ReactNode } from 'react'
import { Folded } from '../art/Folded'

/**
 * Half of each picture card, folded along x = 30: a young general, an empress, an emperor and an opera mask.
 * The first drawing is the paper, the second is what gets snipped out of it.
 */
type Court = 'general' | 'empress' | 'emperor' | 'mask'

const COURTS: Record<Court, { paper: ReactNode; snips: ReactNode }> = {
  general: {
    paper: (
      <>
        <path d="M30 14 C36 14 41 18 42 25 L46 24 L44 31 L42 32 C42 40 37 47 30 48 Z" />
        <path d="M34 15 C38 4 48 -2 57 3 C49 4 43 9 40 18 Z M30 5 L33 12 L30 15 Z" />
        <path d="M30 50 L40 47 L56 57 L59 80 L30 80 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M30 21 L40 24 L40 26 L30 24 Z M30 16 L32 19 L30 21 Z" />
        <path d="M33 32 q4 -3 7 0 q-4 2 -7 0 Z M30 42 q3 0 4 -1 q-1 3 -4 3 Z M33 28 l7 -1 v1.4 l-7 1 Z" />
        <path d="M30 54 L37 60 L30 66 Z M41 53 L54 60 L55 64 L40 57 Z M41 62 l14 6 l0 4 l-15 -6 Z M41 71 l15 5 v4 l-15 -5 Z M30 70 l5 5 l-5 5 Z" />
      </>
    ),
  },
  empress: {
    paper: (
      <>
        <path d="M30 20 C38 20 42 27 41 34 C40 42 36 47 30 48 Z" />
        <path d="M30 4 C40 2 48 8 47 17 C52 20 51 29 45 31 L42 38 C40 28 36 24 30 23 Z" />
        <path d="M46 13 L58 8 L56 12 L60 14 L47 18 Z M54 15 v12 h1.6 v-12 Z" />
        <path d="M30 50 C36 50 38 48 39 47 C50 52 57 64 58 80 L30 80 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M30 8 q6 0 8 5 q-5 0 -8 -1 Z M40 10 q4 2 4 7 q-4 -2 -4 -7 Z M30 15 q8 0 13 8 q-6 -4 -13 -5 Z" />
        <path d="M33 34 q3 -3 6 -1 q-3 3 -6 1 Z M30 42 q3 -1 3 0 q0 2 -3 2.4 Z M30 26 l1.6 2.5 l-1.6 2.5 Z" />
        <path d="M30 54 q7 1 10 -3 q2 9 -10 13 Z M46 58 q7 8 7 18 q-8 -6 -7 -18 Z M30 68 q8 0 10 8 q-6 0 -10 -3 Z" />
      </>
    ),
  },
  emperor: {
    paper: (
      <>
        <path d="M30 6 L52 3 L52 9 L30 12 Z" />
        <path d="M30 12 L42 11 L42 22 L43 30 C43 38 40 42 37 45 C36 54 33 60 30 63 Z" />
        <path d="M49 9 v17 h2 v-17 Z M44.6 10 v12 h1.6 v-12 Z" />
        <path d="M37 50 L43 47 C54 51 59 62 60 80 L30 80 L30 66 C34 62 36 57 37 50 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M30 16 h10 v2.4 h-10 Z M30 21 h10 v1.4 h-10 Z" />
        <path d="M33 31 q3.6 -3 7 -1 q-3 3 -7 1 Z M33 27 l7 -2 v1.6 l-7 2 Z M30 40 q5 0 8 4 q-5 -1 -8 -1.4 Z" />
        <path d="M30 47 l1.4 0 l-1.4 11 Z M33 47 l1.4 0 l-2 9 Z" />
        <path d="M44 53 q10 6 12 22 q-10 -6 -12 -22 Z M34 68 q6 0 8 10 q-6 0 -8 -10 Z" />
      </>
    ),
  },
  mask: {
    paper: (
      <>
        <path d="M30 6 C48 4 57 16 56 34 C55 56 44 72 30 76 Z" />
        <path d="M52 14 C58 8 61 14 60 24 C59 32 57 34 55 34 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M33 35 C38 27 48 28 52 32 C48 40 38 42 33 35 Z" />
        <path d="M30 10 C34 14 34 20 30 24 Z M35 12 C46 12 51 18 51 25 C46 20 40 19 34 24 C37 20 37 16 35 12 Z" />
        <path d="M30 44 q5 3 5 8 q-2 2 -5 1 Z M39 46 C46 45 51 42 53 38 C52 50 47 58 41 62 C44 56 43 50 39 46 Z" />
        <path d="M30 60 q7 0 11 4 q-6 4 -11 4 Z" />
      </>
    ),
  },
}

const COURT_OF_RANK: Record<number, Court> = { 11: 'general', 12: 'empress', 13: 'emperor', 16: 'mask', 17: 'mask' }

export const courtOf = (rank: number): Court | undefined => COURT_OF_RANK[rank]

/** A papercut figure in the card's own ink. Decorative; the corner of the card carries the rank. */
export function CourtFigure({ court, className = '' }: { court: Court; className?: string }) {
  const { paper, snips } = COURTS[court]
  return (
    <svg viewBox="0 0 60 80" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <Folded width={60}>{paper}</Folded>
      </g>
      <g className="fill-card-face">
        <Folded width={60}>{snips}</Folded>
      </g>
    </svg>
  )
}
