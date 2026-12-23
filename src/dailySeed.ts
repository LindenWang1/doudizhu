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

export function todayDailySeed(d: Date = new Date()): { dateKey: string; seed: number } {
  const dateKey = localDateKey(d)
  return { dateKey, seed: dailySeedFromKey(dateKey) }
}

export function formatDailyShare(opts: {
  dateKey: string
  seed: number
  score: number
  landlordWon: boolean
  humanWasLandlord: boolean
  lang: 'en' | 'zh'
}): string {
  const role =
    opts.lang === 'zh'
      ? opts.humanWasLandlord
        ? '地主'
        : '农民'
      : opts.humanWasLandlord
        ? 'Landlord'
        : 'Farmer'
  const side =
    opts.lang === 'zh'
      ? opts.landlordWon
        ? '地主胜'
        : '农民胜'
      : opts.landlordWon
        ? 'Landlord won'
        : 'Farmers won'
  const pts = `${opts.score >= 0 ? '+' : ''}${opts.score}`
  if (opts.lang === 'zh') {
    return `斗地主·今日挑战 ${opts.dateKey} · 种子 ${opts.seed} · ${role} · ${side} · ${pts}`
  }
  return `Dou Di Zhu Daily ${opts.dateKey} · seed ${opts.seed} · ${role} · ${side} · ${pts}`
}
