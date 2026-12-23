import { createDeck, rankLabel } from '../engine'
import type { Card } from '../engine'
import type { Lang } from '../i18n'
import { t } from '../i18n'

const TRACK = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]

interface Props {
  /** Human hand (known) */
  hand: Card[]
  /** Revealed kitty when landlord decided */
  kitty: Card[]
  kittyVisible: boolean
  /** Face-up plays this deal */
  playedPile: Card[]
  lang: Lang
}

/**
 * Fair 记牌: remaining = full deck − (own hand + seen kitty + played cards).
 * Never peeks at opponent hands.
 */
export function CardCounter({ hand, kitty, kittyVisible, playedPile, lang }: Props) {
  const total = new Map<number, number>()
  for (const c of createDeck()) total.set(c.rank, (total.get(c.rank) ?? 0) + 1)

  const seen = [...hand, ...(kittyVisible ? kitty : []), ...playedPile]
  for (const c of seen) total.set(c.rank, (total.get(c.rank) ?? 0) - 1)

  return (
    <div className="counter" aria-label={t('cardCounter', lang)}>
      <span className="counter-label">{t('cardCounter', lang)}</span>
      <div className="counter-row">
        {TRACK.map((r) => {
          const n = Math.max(0, total.get(r) ?? 0)
          return (
            <span key={r} className={`counter-cell ${n === 0 ? 'gone' : n >= 3 ? 'hot' : ''}`}>
              <em>{rankLabel(r, lang)}</em>
              <strong>{n}</strong>
            </span>
          )
        })}
      </div>
    </div>
  )
}
