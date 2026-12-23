/**
 * Daily challenge seed.
 * Date key uses the player's **local calendar date** (YYYY-MM-DD via
 * `getFullYear` / `getMonth` / `getDate`), not UTC — so a challenge day
 * matches “today” on the device clock.
 */

export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** FNV-1a 32-bit → unsigned seed for createGame. Stable for a given date key. */
export function dailySeedFromKey(dateKey: string): number {
  let h = 2166136261
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
