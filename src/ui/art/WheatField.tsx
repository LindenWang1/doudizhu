const STALKS = 46
const WIDTH = 1200
const HEIGHT = 220

/** A repeatable number from 0 to 1, built from integer math. */
const noise = (seed: number) => {
  let hash = Math.imul(seed + 1, 0x9e3779b1)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  hash ^= hash >>> 13
  return ((hash >>> 0) % 1000) / 1000
}

const round = (value: number) => Math.round(value * 10) / 10

type Stalk = { x: number; height: number; lean: number; grains: number; shade: number; delay: number }

const FIELD: Stalk[] = Array.from({ length: STALKS }, (_, index) => ({
  x: round((index + 0.5 + (noise(index) - 0.5) * 0.8) * (WIDTH / STALKS)),
  height: round(90 + noise(index + 100) * 110),
  lean: round((noise(index + 200) - 0.5) * 26),
  grains: 5 + Math.floor(noise(index + 300) * 4),
  shade: round(0.35 + noise(index + 400) * 0.5),
  delay: round(noise(index + 500) * -6),
}))

function StalkShape({ stalk }: { stalk: Stalk }) {
  const top = round(HEIGHT - stalk.height)
  const tipX = round(stalk.x + stalk.lean)
  const grains = Array.from({ length: stalk.grains }, (_, index) => index)
  return (
    <g
      className="wheat-sway"
      style={{ transformOrigin: `${stalk.x}px ${HEIGHT}px`, animationDelay: `${stalk.delay}s`, opacity: stalk.shade }}
    >
      <path d={`M ${stalk.x} ${HEIGHT} Q ${round(stalk.x + stalk.lean * 0.2)} ${round(top + stalk.height * 0.5)} ${tipX} ${top}`} stroke="currentColor" strokeWidth="1.4" fill="none" />
      {grains.map((grain) => {
        const y = round(top + grain * 7)
        const side = grain % 2 ? 1 : -1
        const cx = round(tipX + side * 3.2)
        return <ellipse key={grain} cx={cx} cy={round(y + 4)} rx="2.6" ry="5.5" transform={`rotate(${side * 24} ${cx} ${round(y + 4)})`} fill="currentColor" />
      })}
      <ellipse cx={tipX} cy={round(top - 3)} rx="2.2" ry="5" fill="currentColor" />
    </g>
  )
}

/** Wheat along the horizon, swaying a little in the night wind. The stylesheet holds it still when motion is reduced. */
export function WheatField({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={`pointer-events-none overflow-visible text-[var(--wheat-500)] ${className}`}
    >
      {FIELD.map((stalk, index) => (
        <StalkShape key={index} stalk={stalk} />
      ))}
    </svg>
  )
}
