import { rankLabel } from '../engine'
import type { Card } from '../engine'
import type { Lang } from '../i18n'

const SUIT_GLYPH: Record<string, string> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
  J: '★',
}

/** Centre pip count for standard ranks (face-card style for 10–A). */
function centrePipCount(rank: number): number {
  if (rank >= 11 && rank <= 14) return 1 // J Q K A — large single
  if (rank === 15) return 1 // 2
  if (rank === 10) return 3
  if (rank >= 3 && rank <= 9) return Math.min(rank - 2, 5)
  return 1
}

interface Props {
  card: Card
  selected?: boolean
  small?: boolean
  lang: Lang
  onToggle?: () => void
  disabled?: boolean
}

export function CardView({ card, selected, small, lang, onToggle, disabled }: Props) {
  const red = card.suit === 'H' || card.suit === 'D' || card.rank === 17
  const label = rankLabel(card.rank, lang)
  const suit = SUIT_GLYPH[card.suit]
  const isJoker = card.suit === 'J'
  const isFace = !isJoker && card.rank >= 11 && card.rank <= 14
  const className = [
    'card',
    red ? 'card-red' : 'card-black',
    selected ? 'selected' : '',
    small ? 'small' : '',
    isJoker ? 'joker' : '',
    isFace ? 'face-rank' : '',
    `rank-${card.rank}`,
  ]
    .filter(Boolean)
    .join(' ')

  const pipBody = isJoker ? (
    <span className="pip joker-pip">
      <span className="joker-star">★</span>
      <span className="joker-word">{card.rank === 17 ? '大王' : '小王'}</span>
    </span>
  ) : (
    <span className={`pip pip-n${centrePipCount(card.rank)}`} data-suit={suit}>
      {Array.from({ length: centrePipCount(card.rank) }).map((_, i) => (
        <span key={i} className="pip-mark">
          {suit}
        </span>
      ))}
    </span>
  )

  const body = (
    <>
      <span className="corner top">
        <span className="rank">{label}</span>
        <span className="suit">{suit}</span>
      </span>
      <span className="suit-wash" aria-hidden>
        {isJoker ? '★' : suit}
      </span>
      {pipBody}
      <span className="corner bottom">
        <span className="rank">{label}</span>
        <span className="suit">{suit}</span>
      </span>
    </>
  )

  if (!onToggle) {
    return (
      <div className={`${className} decorative`} aria-hidden>
        {body}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={className}
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${label} ${suit}`}
    >
      {body}
    </button>
  )
}

export function CardBack({ count }: { count?: number }) {
  return (
    <div className="card back" aria-hidden>
      <div className="back-pattern" />
      {count !== undefined && <span className="back-count">{count}</span>}
    </div>
  )
}
