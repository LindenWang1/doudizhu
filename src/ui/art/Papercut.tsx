import type { ReactNode } from 'react'
import type { Mood } from '../../game/moods'
import { Folded } from './Folded'

export type Figure = 'ox' | 'hare' | 'tiger'
export type Role = 'landlord' | 'farmer'

interface FigureShape {
  /** Half of the figure, folded along x = 50. */
  paper: ReactNode
  snips: ReactNode
  /** The middle of the right eye. */
  eye: { x: number; y: number }
  /** Where the brim of a hat rests. */
  brim: number
}

const FIGURES: Record<Figure, FigureShape> = {
  ox: {
    eye: { x: 63, y: 49 },
    brim: 27,
    paper: (
      <>
        <path d="M50 27 C58 24 66 27 71 34 C75 44 73 56 67 68 C65 80 60 90 50 91 Z" />
        <path d="M61 30 C72 30 82 23 83 7 C93 21 88 37 70 41 Z" />
        <path d="M71 40 C80 38 90 42 96 50 C87 57 78 55 71 49 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M60 60 q5 -1 7 -5 q1 6 -5 10 Z M57 66 q4 0 6 -2 q0 5 -5 8 Z" />
        <ellipse cx="57" cy="79" rx="3" ry="4.2" />
        <path d="M50 85 q5 0 7 -1 q-3 4 -7 4 Z M77 44 q8 0 12 5 q-7 1 -12 -5 Z M74 34 q7 -4 9 -12 q3 10 -9 12 Z" />
      </>
    ),
  },
  hare: {
    eye: { x: 63, y: 62 },
    brim: 47,
    paper: (
      <>
        <path d="M50 44 C62 43 74 53 74 67 C74 82 62 92 50 92 Z" />
        <path d="M52 50 C50 30 55 8 67 5 C78 10 77 34 68 53 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M60 42 C58 28 61 15 67 12 C71 18 70 32 65 43 Z" />
        <path d="M50 72 L55 72 L50 78 Z M50 82 q4 0 7 -3 q-1 6 -7 6 Z" />
        <path d="M61 73 l12 -3 l-11 5 Z M61 77 l12 1 l-12 1.6 Z M60 81 l10 5 l-11 -2.6 Z" />
      </>
    ),
  },
  tiger: {
    eye: { x: 65, y: 53 },
    brim: 25,
    paper: (
      <>
        <path d="M50 24 C66 23 82 34 85 52 L91 62 L83 64 L86 74 L77 74 C70 86 60 92 50 92 Z" />
        <path d="M66 31 C68 16 80 10 90 16 C95 27 90 39 80 43 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M74 30 C75 22 81 18 86 21 C88 28 85 34 80 37 Z" />
        <path d="M50 66 h7 q-1 7 -7 8 Z M50 79 q8 1 12 -5 q0 11 -12 11 Z" />
        <path d="M84 52 l-10 2 l9 3 Z M83 64 l-11 -1 l9 5 Z M74 74 l-8 -4 l5 8 Z" />
        <path d="M66 74 q2 -1 3 -3 M50 36 h9 v3 h-9 Z M50 42 h6 v3 h-6 Z" />
      </>
    ),
  },
}

/** Drawn for the right eye around its own middle, with the nose to the left. */
const EYES: Record<Mood, ReactNode> = {
  calm: <path d="M-7 1 C-3 -5 3 -5 6.5 -1 C3 5 -2 5 -7 1 Z" />,
  happy: <path d="M-7 3 C-5 -6 5 -6 7 3 C4 -1.5 -4 -1.5 -7 3 Z" />,
  worried: (
    <>
      <circle r="5.6" />
      <circle r="2" fill="currentColor" />
      <path d="M-7 -11 L6 -7.5 L6 -5.5 L-7 -9 Z" />
    </>
  ),
  angry: (
    <>
      <path d="M-7 3 L6.5 -3 C6.5 3 0 6.5 -7 3 Z" />
      <path d="M-8 -1.5 L7 -8.5 L7 -5.5 L-7 1 Z" />
    </>
  ),
  sad: <path d="M-7 -2 C-4 4.5 4 4.5 7 1 C5 7 -6 7 -7 -2 Z" />,
}

const HATS: Record<Role, ReactNode> = {
  landlord: (
    <g className="text-card-ink">
      <path d="M50 -21 C63 -21 70 -12 71 -2 L50 -2 Z" />
      <path d="M50 -3 H73 V4 H50 Z" />
      <circle cx="50" cy="-23" r="4.5" className="text-stamp" />
      <path d="M50 -1 h4 l-4 4 Z" className="text-stamp" />
    </g>
  ),
  farmer: (
    <g className="text-(--wheat-500)">
      <path d="M50 -20 C58 -17 68 -4 86 4 C74 8 60 8 50 8 Z" />
      <path d="M50 -8 L63 0 L62 1.5 L50 -5 Z M50 0 L72 4.5 L71 5.5 L50 3 Z" className="text-card-face" />
    </g>
  ),
}

interface PapercutProps {
  figure: Figure
  mood?: Mood
  role?: Role | null
  className?: string
}

/** A red papercut portrait on a paper disc. Decorative; the name beside it carries the meaning. */
export function Papercut({ figure, mood = 'calm', role = null, className = '' }: PapercutProps) {
  const { paper, snips, eye, brim } = FIGURES[figure]
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`shrink-0 rounded-full bg-card-face p-[8%] text-card-red ${className}`}>
      <g fill="currentColor">
        <Folded>{paper}</Folded>
      </g>
      <g className="fill-card-face">
        <Folded>
          {snips}
          <g transform={`translate(${eye.x} ${eye.y})`}>
            <g className="papercut-blink">{EYES[mood]}</g>
          </g>
        </Folded>
      </g>
      {role && (
        <g transform={`translate(0 ${brim})`} stroke="var(--color-card-face)" strokeWidth="1.6" className="[&_*]:fill-current">
          <Folded>{HATS[role]}</Folded>
        </g>
      )}
    </svg>
  )
}
