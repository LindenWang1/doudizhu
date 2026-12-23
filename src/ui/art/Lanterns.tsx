/** A paper lantern on its string. Lit ones glow; the rest wait in the dark. */
export function Lantern({ lit, className = '' }: { lit: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 60 120"
      aria-hidden="true"
      data-lit={lit}
      className={`lantern overflow-visible ${className}`}
    >
      <path d="M30 0 V22" stroke="var(--wheat-700)" strokeWidth="1.6" />
      <circle className="lantern-glow" cx="30" cy="48" r="58" />
      <ellipse className="lantern-paper" cx="30" cy="48" rx="27" ry="23" />
      <path
        d="M30 25 C10 32 10 64 30 71 M30 25 C50 32 50 64 30 71 M30 25 V71"
        fill="none"
        stroke="var(--lantern-rib)"
        strokeWidth="1.6"
      />
      <path d="M19 21 h22 v6 h-22 Z M19 69 h22 v6 h-22 Z" fill="var(--wheat-500)" />
      <path d="M30 75 v8 M25 83 h10 M26 84 v24 M30 84 v28 M34 84 v24" stroke="var(--lantern-tassel)" strokeWidth="2" fill="none" />
    </svg>
  )
}

/** Where each lantern hangs, in the order they light: across the table and a little higher toward the middle. */
const HOOKS = [
  { left: '22.5%', drop: '0%' },
  { left: '77.5%', drop: '0%' },
  { left: '27.5%', drop: '-14%' },
  { left: '72.5%', drop: '-14%' },
  { left: '17.5%', drop: '18%' },
  { left: '82.5%', drop: '18%' },
]

/** One more lantern lights each time the stake doubles. */
export function StakeLanterns({ stake, className = '' }: { stake: number; className?: string }) {
  const doublings = Math.round(Math.log2(stake))
  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      {HOOKS.map(({ left, drop }, index) => (
        <span key={left} className="lantern-hook absolute top-0 block" style={{ left, translate: `-50% ${drop}`, animationDelay: `${index * -1.3}s` }}>
          <Lantern lit={index < doublings} className="h-22 w-11" />
        </span>
      ))}
    </div>
  )
}
