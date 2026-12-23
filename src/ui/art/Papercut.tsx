import type { ReactNode } from 'react'
import { useId } from 'react'

/** Half of each figure, folded along x = 50 the way a real papercut is. Holes are the snips. */
const FIGURES: Record<'ox' | 'hare', { paper: ReactNode; snips: ReactNode }> = {
  ox: {
    paper: (
      <>
        <path d="M50 27 C58 24 66 27 71 34 C75 44 73 56 67 68 C65 80 60 90 50 91 Z" />
        <path d="M61 30 C72 30 82 23 83 7 C93 21 88 37 70 41 Z" />
        <path d="M71 40 C80 38 90 42 96 50 C87 57 78 55 71 49 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M56 49 C60 43 66 43 69 48 C65 53 60 54 56 49 Z" />
        <path d="M50 29 L54 36 L50 44 Z" />
        <path d="M57 32 q5 1 7 6 q-6 0 -7 -6 Z M60 58 q5 -1 7 -5 q1 6 -5 10 Z M57 64 q4 0 6 -2 q0 5 -5 8 Z" />
        <ellipse cx="57" cy="79" rx="3" ry="4.2" />
        <path d="M50 85 q5 0 7 -1 q-3 4 -7 4 Z M77 44 q8 0 12 5 q-7 1 -12 -5 Z M74 34 q7 -4 9 -12 q3 10 -9 12 Z" />
      </>
    ),
  },
  hare: {
    paper: (
      <>
        <path d="M50 44 C62 43 74 53 74 67 C74 82 62 92 50 92 Z" />
        <path d="M52 50 C50 30 55 8 67 5 C78 10 77 34 68 53 Z" />
      </>
    ),
    snips: (
      <>
        <path d="M60 42 C58 28 61 15 67 12 C71 18 70 32 65 43 Z" />
        <path d="M57 62 C60 56 67 56 69 62 C66 67 60 67 57 62 Z" />
        <path d="M50 72 L55 72 L50 78 Z M50 82 q4 0 7 -3 q-1 6 -7 6 Z" />
        <path d="M61 73 l12 -3 l-11 5 Z M61 77 l12 1 l-12 1.6 Z M60 81 l10 5 l-11 -2.6 Z" />
        <path d="M50 47 q4 4 0 11 Z M56 49 q6 0 9 5 q-7 1 -9 -5 Z" />
      </>
    ),
  },
}

function Folded({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="matrix(-1 0 0 1 100 0)">{children}</g>
    </>
  )
}

/** A red papercut portrait on a paper disc. Decorative; the name beside it carries the meaning. */
export function Papercut({ figure, className = '' }: { figure: 'ox' | 'hare'; className?: string }) {
  const mask = useId()
  const { paper, snips } = FIGURES[figure]
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`shrink-0 rounded-full bg-card-face p-[8%] text-card-red ${className}`}>
      <mask id={mask}>
        <g fill="white">
          <Folded>{paper}</Folded>
        </g>
        <g fill="black">
          <Folded>{snips}</Folded>
        </g>
      </mask>
      <rect width="100" height="100" fill="currentColor" mask={`url(#${mask})`} />
    </svg>
  )
}
