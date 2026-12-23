export interface Scrap {
  x: number
  y: number
  speedX: number
  speedY: number
  angle: number
  spin: number
  size: number
  color: string
  /** Seconds before it appears, then seconds it lasts. */
  wait: number
  life: number
  age: number
  spark: boolean
}

export type Show = 'bomb' | 'rocket' | 'win' | 'spring'

export interface Room {
  width: number
  height: number
}

const PAPER = ['#c8321f', '#e0492f', '#f2c14e', '#fbf6ea', '#a92617']
const FIRE = ['#ffd777', '#ff9d4d', '#ff6a45', '#fff3cf']
const PETALS = ['#f7b9b4', '#fbd9d2', '#ef8f8b', '#fff1ec']

const between = (low: number, high: number) => low + Math.random() * (high - low)
const oneOf = (colors: string[]) => colors[Math.floor(Math.random() * colors.length)]

const scrap = (parts: Partial<Scrap> & Pick<Scrap, 'x' | 'y' | 'color'>): Scrap => ({
  speedX: 0,
  speedY: 0,
  angle: between(0, 6.3),
  spin: between(-7, 7),
  size: between(5, 12),
  wait: 0,
  life: between(1.4, 2.4),
  age: 0,
  spark: false,
  ...parts,
})

function burst(count: number, x: number, y: number, speed: number, parts: Partial<Scrap> & { colors: string[] }): Scrap[] {
  const { colors, ...rest } = parts
  return Array.from({ length: count }, () => {
    const direction = between(0, Math.PI * 2)
    const push = speed * Math.sqrt(between(0.08, 1))
    return scrap({ x, y, speedX: Math.cos(direction) * push, speedY: Math.sin(direction) * push, color: oneOf(colors), ...rest })
  })
}

const firework = (x: number, y: number, wait: number, reach: number) =>
  burst(70, x, y, reach, { colors: FIRE, spark: true, wait, life: between(0.9, 1.3), size: 2.4 })

const falling = (count: number, { width }: Room, colors: string[], over: number) =>
  Array.from({ length: count }, () =>
    scrap({ x: between(0, width), y: between(-60, -10), speedX: between(-40, 40), speedY: between(60, 170), color: oneOf(colors), wait: between(0, over), life: between(3.2, 5) }),
  )

/** Every piece of paper or spark a show needs, ready to be let go. */
export function scrapsFor(show: Show, room: Room): Scrap[] {
  const { width, height } = room
  const reach = Math.min(width, height)
  switch (show) {
    case 'bomb':
      return [...burst(110, width / 2, height * 0.38, reach * 1.5, { colors: PAPER }), ...burst(36, width / 2, height * 0.38, reach * 1.2, { colors: FIRE, spark: true, life: 0.6, size: 2.6 })]
    case 'rocket':
      return [
        ...firework(width * 0.5, height * 0.24, 0.42, reach * 0.95),
        ...firework(width * 0.24, height * 0.3, 0.72, reach * 0.6),
        ...firework(width * 0.76, height * 0.27, 0.9, reach * 0.65),
        ...falling(50, room, PAPER, 1.4),
      ]
    case 'spring':
      return falling(110, room, PETALS, 2.2)
    case 'win':
      return [...firework(width * 0.2, height * 0.26, 0.15, reach * 0.5), ...firework(width * 0.8, height * 0.22, 0.45, reach * 0.55), ...falling(120, room, PAPER, 2)]
  }
}

const GRAVITY = 420
const TERMINAL = 190

/** Moves one piece on by a moment. Paper slows down and flutters; sparks fly on and burn out. */
export function advance(piece: Scrap, seconds: number): boolean {
  if (piece.wait > 0) {
    piece.wait -= seconds
    return true
  }
  piece.age += seconds
  const drag = Math.exp(-(piece.spark ? 2.2 : 3) * seconds)
  piece.speedX *= drag
  piece.speedY = piece.spark ? piece.speedY * drag + 130 * seconds : Math.min(piece.speedY * drag + GRAVITY * seconds, TERMINAL * 3)
  piece.x += (piece.speedX + (piece.spark ? 0 : Math.sin(piece.age * 5 + piece.angle) * 34)) * seconds
  piece.y += piece.speedY * seconds
  piece.angle += piece.spin * seconds
  return piece.age < piece.life
}
