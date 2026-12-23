import { BIG_JOKER, SMALL_JOKER, rankLabel, type Card } from '../../engine'
import { CourtFigure, courtOf } from './CourtFigure'

export type CardSize = 'xs' | 'sm' | 'trick' | 'hand'

const SIZES: Record<CardSize, { box: string; rank: string; pip: string }> = {
  xs: { box: 'h-10 w-7 sm:h-14 sm:w-10 short:h-10 short:w-7', rank: 'text-caption', pip: 'hidden' },
  sm: { box: 'h-15 w-11 sm:h-20 sm:w-14 short:h-13 short:w-10', rank: 'text-small sm:text-body short:text-small', pip: 'text-body sm:text-heading short:text-body' },
  /** Sized by the space in the middle of the table. See `.trick` in the stylesheet. */
  trick: {
    box: 'h-(--trick-card) w-[calc(var(--trick-card)*0.7)]',
    rank: 'text-[length:calc(var(--trick-card)*0.2)]',
    pip: 'text-[length:calc(var(--trick-card)*0.32)]',
  },
  hand: {
    box: 'h-22 w-15.5 sm:h-29 sm:w-20 lg:h-34 lg:w-24 short:h-23 short:w-16',
    rank: 'text-lead sm:text-heading short:text-lead',
    pip: 'text-heading sm:text-4xl lg:text-5xl short:text-heading',
  },
}

const SUIT_GLYPHS: Record<Card['suit'], string> = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E', J: '★' }

const isJoker = (card: Card) => card.rank === SMALL_JOKER || card.rank === BIG_JOKER
const isRed = (card: Card) => card.suit === 'H' || card.suit === 'D' || card.rank === BIG_JOKER

function JokerFace({ card, size }: { card: Card; size: CardSize }) {
  return (
    <>
      <span className={`w-[1.3em] text-center font-brush leading-[1.05] ${SIZES[size].rank}`}>
        {card.rank === BIG_JOKER ? '大' : '小'}
        <br />王
      </span>
    </>
  )
}

function NumberFace({ card, size }: { card: Card; size: CardSize }) {
  return (
    <>
      <span className={`flex w-[1.25em] flex-col items-center font-display leading-none font-bold ${SIZES[size].rank}`}>
        {rankLabel(card.rank)}
        <span className="mt-0.5 text-[0.85em]">{SUIT_GLYPHS[card.suit]}</span>
      </span>
      {!courtOf(card.rank) && <span className={`absolute right-1.5 bottom-1 leading-none ${SIZES[size].pip}`}>{SUIT_GLYPHS[card.suit]}</span>}
    </>
  )
}

/** Under the next card only a strip shows, so the figure shrinks to stay whole inside it. */
const COURT_PLACES = { whole: 'right-[3%] h-[66%] w-[72%]', covered: 'left-[3%] h-[45%] w-[45%]' }

/** The papercut on a picture card. The smallest cards only have room for the corner. */
function Picture({ card, size, covered }: Required<Pick<PlayingCardProps, 'card' | 'size' | 'covered'>>) {
  const court = courtOf(card.rank)
  return court && size !== 'xs' ? <CourtFigure court={court} className={`absolute bottom-[2%] ${COURT_PLACES[covered ? 'covered' : 'whole']}`} /> : null
}

interface PlayingCardProps {
  card: Card
  size?: CardSize
  /** Whether the next card in the row lies over most of this one. */
  covered?: boolean
  className?: string
}

/** A card face. Decorative: whatever holds it supplies the words. */
export function PlayingCard({ card, size = 'sm', covered = false, className = 'shadow-card' }: PlayingCardProps) {
  const ink = isRed(card) ? 'text-card-red' : 'text-card-ink'
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 flex-col items-start overflow-hidden rounded-card bg-card-face px-0.5 pt-1 select-none ${ink} ${SIZES[size].box} ${className}`}
    >
      <Picture card={card} size={size} covered={covered} />
      {isJoker(card) ? <JokerFace card={card} size={size} /> : <NumberFace card={card} size={size} />}
    </span>
  )
}

export function CardBack({ size = 'sm' }: { size?: CardSize }) {
  return (
    <span aria-hidden="true" className={`block shrink-0 rounded-card bg-card-face p-[3px] shadow-card ${SIZES[size].box}`}>
      <span className="card-back-print @container flex size-full items-center justify-center rounded-[0.3rem]">
        <span className="flex aspect-square w-[58%] items-center justify-center rounded-full bg-card-face font-brush text-[36cqw] leading-none text-card-ink">
          地
        </span>
      </span>
    </span>
  )
}

/** How much of each card shows in an overlapping row. The last card shows whole. */
export const overlapFor = (size: CardSize) =>
  `min-w-0 last:max-w-none last:flex-none ${
    size === 'trick'
      ? 'max-w-[calc(var(--trick-card)*0.34)] flex-[1_1_calc(var(--trick-card)*0.34)]'
      : 'max-w-5 flex-[1_1_1.25rem] sm:max-w-7'
  }`

/** Cards laid in an overlapping row that never grows wider than its space. */
export function CardRow({ cards, size = 'sm' }: { cards: Card[]; size?: CardSize }) {
  return (
    <span className="flex max-w-full min-w-0">
      {cards.map((card, index) => (
        <span key={card.id} className={overlapFor(size)}>
          <PlayingCard card={card} size={size} covered={index < cards.length - 1} />
        </span>
      ))}
    </span>
  )
}
