import { useRef, type KeyboardEvent, type PointerEvent as REPointerEvent } from 'react'
import { rankLabel, type Card } from '../engine'
import type { Lang } from '../i18n'
import { CardView } from './CardView'

const SUIT_NAME: Record<string, { en: string; zh: string }> = {
  S: { en: 'spades', zh: '黑桃' },
  H: { en: 'hearts', zh: '红桃' },
  D: { en: 'diamonds', zh: '方块' },
  C: { en: 'clubs', zh: '梅花' },
  J: { en: 'joker', zh: '王' },
}

interface Props {
  /** Ordered groups; visual gap between each. Peek-only hits inside each group. */
  segments: Card[][]
  selected: Set<number>
  lang: Lang
  onToggle: (id: number) => void
  /** Replace selection with a set of ids (drag-band). */
  onSelectIds?: (ids: number[]) => void
  interactive?: boolean
  /** Enable drag-band multi-select across peek strips. */
  dragSelect?: boolean
}

/**
 * Peek-strip hit targets per group: each slot's clickable width is only the fan pitch.
 * Card faces are pointer-events:none so a lifted/full-width face never steals
 * clicks from the neighbour to the right.
 *
 * Drag-band: pointerdown on a hit starts a band; pointerenter on other hits
 * while dragging toggles into the band set. Faces stay non-interactive.
 */
export function HandFan({
  segments,
  selected,
  lang,
  onToggle,
  onSelectIds,
  interactive = true,
  dragSelect = true,
}: Props) {
  const flat = segments.flat()
  const dragging = useRef(false)
  const band = useRef<Set<number>>(new Set())
  const anchor = useRef<number | null>(null)
  const moved = useRef(false)

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!interactive || flat.length === 0) return
    const nodes = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('[data-hand-hit="1"]'),
    )
    const idx = nodes.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      if (idx < 0) {
        nodes[0]?.focus()
        return
      }
      const next =
        e.key === 'ArrowRight'
          ? Math.min(nodes.length - 1, idx + 1)
          : Math.max(0, idx - 1)
      nodes[next]?.focus()
    }
    if ((e.key === 'Enter' || e.key === ' ') && idx >= 0) {
      e.preventDefault()
      const id = Number(nodes[idx].dataset.cardId)
      if (interactive && Number.isFinite(id)) onToggle(id)
    }
  }

  function hitIdFromEvent(e: REPointerEvent<HTMLElement>): number | null {
    const el = (e.target as HTMLElement).closest('[data-hand-hit="1"]') as HTMLElement | null
    if (!el) return null
    const id = Number(el.dataset.cardId)
    return Number.isFinite(id) ? id : null
  }

  function idFromPoint(clientX: number, clientY: number): number | null {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null
    const hit = el?.closest?.('[data-hand-hit="1"]') as HTMLElement | null
    if (!hit) return null
    const id = Number(hit.dataset.cardId)
    return Number.isFinite(id) ? id : null
  }

  function onPointerDown(e: REPointerEvent<HTMLDivElement>) {
    if (!interactive || !dragSelect || !onSelectIds) return
    if (e.button !== 0) return
    const id = hitIdFromEvent(e) ?? idFromPoint(e.clientX, e.clientY)
    if (id === null) return
    dragging.current = true
    moved.current = false
    anchor.current = id
    band.current = new Set([id])
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: REPointerEvent<HTMLDivElement>) {
    if (!dragging.current || !onSelectIds) return
    const id = idFromPoint(e.clientX, e.clientY)
    if (id === null) return
    if (!band.current.has(id)) {
      moved.current = true
      band.current.add(id)
      onSelectIds([...band.current])
    } else if (moved.current) {
      onSelectIds([...band.current])
    }
  }

  function onPointerUp(e: REPointerEvent<HTMLDivElement>) {
    if (!dragging.current) return
    dragging.current = false
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    const id = anchor.current
    if (!moved.current && id !== null) {
      onToggle(id)
    } else if (moved.current && onSelectIds) {
      onSelectIds([...band.current])
    }
    band.current = new Set()
    anchor.current = null
  }

  return (
    <div
      className="hand-fan"
      role="list"
      aria-label={lang === 'zh' ? '手牌' : 'Hand'}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="hand-fan"
      data-drag-select={dragSelect ? '1' : '0'}
    >
      {segments.map((cards, si) => {
        const n = cards.length
        if (n === 0) return null
        const strideRem =
          n >= 20 ? 1.65 : n >= 17 ? 1.85 : n >= 12 ? 2.15 : n >= 6 ? 2.45 : 2.7
        const trackW = Math.max(strideRem * Math.max(n - 1, 0) + 5.4, 5.4)
        return (
          <div
            key={`seg-${si}-${cards[0]?.id ?? si}`}
            className={`hand-segment ${si > 0 ? 'has-gap' : ''}`}
            data-group-index={si}
            style={{ width: `${trackW}rem`, maxWidth: '100%' }}
          >
            <div className="hand-track" style={{ width: '100%' }}>
              {cards.map((card, i) => {
                const isLast = i === n - 1
                const peek =
                  isLast || n <= 1
                    ? '5.4rem'
                    : `calc((100% - 5.4rem) / ${Math.max(n - 1, 1)})`
                return (
                  <div
                    key={card.id}
                    className={`hand-slot ${selected.has(card.id) ? 'is-selected' : ''} ${isLast ? 'last' : ''}`}
                    style={{
                      zIndex: i,
                      left: n <= 1 ? 0 : `calc(${i} * (100% - 5.4rem) / ${n - 1})`,
                      width: peek,
                    }}
                    role="listitem"
                  >
                    <button
                      type="button"
                      className="hand-hit"
                      data-hand-hit="1"
                      data-card-id={card.id}
                      aria-pressed={selected.has(card.id)}
                      aria-label={`${rankLabel(card.rank, lang)} ${
                        lang === 'zh' ? SUIT_NAME[card.suit].zh : SUIT_NAME[card.suit].en
                      }`}
                      disabled={!interactive}
                      onClick={(ev) => {
                        // Drag path handles selection; suppress duplicate when dragSelect on
                        if (dragSelect && onSelectIds) {
                          ev.preventDefault()
                          return
                        }
                        if (interactive) onToggle(card.id)
                      }}
                    />
                    <div className="card-face" aria-hidden>
                      <CardView
                        card={card}
                        lang={lang}
                        selected={selected.has(card.id)}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
