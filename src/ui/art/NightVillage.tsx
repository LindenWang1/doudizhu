import { memo } from 'react'
import { noise, round } from './noise'

const WIDTH = 1600
const HEIGHT = 520

/** A soft mountain skyline from one side to the other, closed along the bottom. */
function ridge(seed: number, base: number, rise: number, step: number): string {
  const peaks = Array.from({ length: Math.ceil(WIDTH / step) + 2 }, (_, index) => ({
    x: (index - 0.5) * step,
    y: round(base - rise * (0.25 + 0.75 * noise(seed + index)) * (index % 2 ? 1 : 0.45)),
  }))
  const curve = peaks.slice(1).map(({ x, y }, index) => {
    const middle = (peaks[index].x + x) / 2
    return `C ${middle} ${peaks[index].y} ${middle} ${y} ${x} ${y}`
  })
  return `M ${peaks[0].x} ${HEIGHT} L ${peaks[0].x} ${peaks[0].y} ${curve.join(' ')} L ${WIDTH + step} ${HEIGHT} Z`
}

const RIDGES = [
  { path: ridge(3, 335, 190, 230), tone: 'var(--night-far)' },
  { path: ridge(41, 390, 170, 170), tone: 'var(--night-mid)' },
  { path: ridge(87, 440, 110, 230), tone: 'var(--night-near)' },
]

const STARS = Array.from({ length: 44 }, (_, index) => ({
  x: round(noise(index + 600) * WIDTH),
  y: round(noise(index + 700) * 250),
  size: round(0.8 + noise(index + 800) * 1.5),
  glow: round(0.3 + noise(index + 900) * 0.6),
}))

interface HouseShape {
  x: number
  y: number
  width: number
  lit: boolean
}

const HOUSES: HouseShape[] = [
  { x: 40, y: 452, width: 104, lit: true },
  { x: 168, y: 464, width: 78, lit: false },
  { x: 262, y: 448, width: 118, lit: true },
  { x: 432, y: 470, width: 70, lit: true },
  { x: 1086, y: 470, width: 76, lit: true },
  { x: 1190, y: 450, width: 112, lit: true },
  { x: 1330, y: 466, width: 74, lit: false },
  { x: 1428, y: 448, width: 124, lit: true },
]

/** Tiled roof with upturned eaves, whitewashed wall and a paper window. */
function House({ x, y, width, lit }: HouseShape) {
  const eave = width * 0.14
  const peak = y - width * 0.34
  const window = width * 0.2
  const middle = x + width / 2
  return (
    <g>
      <rect x={x} y={y} width={width} height={HEIGHT - y} fill="var(--night-wall)" />
      <path
        d={`M ${x - eave} ${y - 3} Q ${x + width * 0.12} ${y} ${x + width * 0.26} ${peak} L ${x + width * 0.74} ${peak} Q ${x + width * 0.88} ${y} ${x + width + eave} ${y - 3} L ${x + width + eave * 0.4} ${y + 5} L ${x - eave * 0.4} ${y + 5} Z`}
        fill="var(--night-roof)"
      />
      <path d={`M ${x + width * 0.22} ${peak} l ${-width * 0.03} ${-width * 0.06} L ${x + width * 0.81} ${peak - width * 0.06} l ${-width * 0.03} ${width * 0.06} Z`} fill="var(--night-roof)" />
      {[middle - window * 1.4, middle + window * 0.4].map((left) => (
        <g key={left}>
          <rect x={left} y={y + 15} width={window} height={window} fill={lit ? 'var(--wheat-400)' : 'var(--night-near)'} />
          <path
            d={`M ${left + window / 2} ${y + 15} v ${window} M ${left} ${y + 15 + window / 2} h ${window}`}
            stroke="var(--night-roof)"
            strokeWidth="2"
          />
        </g>
      ))}
    </g>
  )
}

function Moon() {
  return (
    <g>
      <circle cx="1290" cy="200" r="150" fill="var(--wheat-200)" opacity="0.04" />
      <circle cx="1290" cy="200" r="106" fill="var(--wheat-200)" opacity="0.06" />
      <circle cx="1290" cy="200" r="66" fill="var(--wheat-200)" />
      <path
        transform="translate(150 50)"
        d="M1118 182 c-10 -14 -4 -34 14 -38 c-10 -12 -16 -28 -10 -34 c8 0 14 14 17 27 c3 -12 11 -24 18 -22 c4 9 -4 22 -11 30 c12 4 16 16 8 24 c6 6 5 16 -3 18 Z"
        fill="var(--wheat-300)"
      />
    </g>
  )
}

/** One curl of the scrolling cloud found on old porcelain and robes. */
const CLOUD =
  'M0 40 C-4 26 14 18 24 26 C26 8 54 4 60 22 C74 10 96 18 92 34 C108 30 122 38 116 48 L4 48 C-4 48 -4 42 0 40 Z M26 38 C34 28 48 32 46 40 M64 36 C72 26 86 30 84 40'

function Clouds() {
  return (
    <g fill="var(--night-cloud)" stroke="var(--night-far)" strokeWidth="2.5">
      <path d={CLOUD} transform="translate(1180 214) scale(1.2)" />
      <path d={CLOUD} transform="translate(330 150) scale(1)" />
      <path d={CLOUD} transform="translate(1440 120) scale(0.8)" />
    </g>
  )
}

/** A cloud on a layer of its own, so its slow drift never redraws the village. */
export function DriftingCloud({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-6 0 130 54" aria-hidden="true" className={`cloud-drift pointer-events-none ${className}`}>
      <path d={CLOUD} fill="var(--night-cloud)" stroke="var(--night-far)" strokeWidth="2.5" />
    </svg>
  )
}

/** The village at night, cut from layers of blue paper. It sits behind the table and on the front page. */
export const NightVillage = memo(function NightVillage({ className = '' }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={`pointer-events-none ${className}`}>
      {STARS.map(({ x, y, size, glow }) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={size} opacity={glow} fill="var(--deed-100)" />
      ))}
      <Moon />
      <Clouds />
      {RIDGES.map(({ path, tone }) => (
        <g key={path}>
          <path d={path} fill="var(--indigo-975)" opacity="0.35" transform="translate(0 -5)" />
          <path d={path} fill={tone} />
        </g>
      ))}
      {HOUSES.map((house) => (
        <House key={house.x} {...house} />
      ))}
    </svg>
  )
})
