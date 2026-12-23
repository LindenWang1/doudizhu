/** A repeatable number from 0 to 1, built from integer math, so drawn scenery is the same every time. */
export const noise = (seed: number) => {
  let hash = Math.imul(seed + 1, 0x9e3779b1)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  hash ^= hash >>> 13
  return ((hash >>> 0) % 1000) / 1000
}

export const round = (value: number) => Math.round(value * 10) / 10
